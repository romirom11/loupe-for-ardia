import type { ViewContext } from "ardia/ui";
import { Modal, TextInput } from "ardia/widgets";
import { HOTKEYS, LANGUAGES, MAX_ACTIONS, defaultAreaActions, defaultTextActions, newActionId, normalize } from "./prompt";
import type { ActionKind, CodexModel, Hotkey, Model, Provider, QuickAction, Settings } from "./prompt";
import { loadSettings, saveSettings } from "./store";
import { closeSettings } from "./dock";

type ListKey = "textActions" | "areaActions";
type Menu = "language" | "hotkey" | null;
type Confirm = { kind: "reset"; list: ListKey } | { kind: "delete"; list: ListKey; id: string } | null;
type Screen = { list: ListKey; id: string } | null;

const LIST_TITLES: Record<ListKey, string> = {
  textActions: "Text Selection Commands",
  areaActions: "Circled Area Commands",
};

const KEY_LABELS: Record<Hotkey, string> = {
  Alt: "⌥ Option",
  Shift: "⇧ Shift",
  Control: "⌃ Control",
  Meta: "⌘ Command",
};

const KIND_LABELS: Record<ActionKind, string> = { prompt: "Prompt", url: "Link", copy: "Copy" };

const KIND_FOOTERS: Record<ActionKind, string> = {
  prompt:
    "Write what the assistant should do. {text} inserts the selection and {language} your answer language. Without {text}, the selection is sent along automatically.",
  url: "Opens a new tab. {text} is replaced with the selection, for example https://www.google.com/search?q={text}",
  copy: "Copies the selected text, or a screenshot of the circled area when it has no readable text.",
};

function Group(props: { title?: string; footer?: string; children?: unknown }) {
  return (
    <div class="flex flex-col gap-[6px]">
      {props.title ? <div class="px-[4px] text-[12px] font-semibold text-muted">{props.title}</div> : null}
      <div class="flex flex-col rounded-[10px] bg-surface border border-border overflow-hidden">{props.children}</div>
      {props.footer ? <div class="px-[4px] text-[11px] leading-snug text-muted">{props.footer}</div> : null}
    </div>
  );
}

function Divider() {
  return <div class="h-[1px] ml-[12px] bg-border" />;
}

function Row(props: { label: string; children?: unknown; tap?: () => void; divider?: boolean }) {
  return (
    <div class="flex flex-col">
      <div
        class={
          props.tap
            ? "flex flex-row items-center gap-[12px] min-h-[36px] px-[12px] cursor-pointer hover:bg-surface-hover"
            : "flex flex-row items-center gap-[12px] min-h-[36px] px-[12px]"
        }
        onClick={props.tap ? () => props.tap?.() : undefined}
      >
        <div class="flex-1 min-w-0 text-[13px] text-foreground truncate">{props.label}</div>
        {props.children}
      </div>
      {props.divider === false ? null : <Divider />}
    </div>
  );
}

function PopUpButton(props: { value: string; open: boolean; toggle: () => void }) {
  return (
    <div
      class={
        props.open
          ? "flex flex-row items-center gap-[6px] h-[24px] pl-[8px] pr-[6px] rounded-[6px] bg-surface-hover border border-accent cursor-pointer"
          : "flex flex-row items-center gap-[6px] h-[24px] pl-[8px] pr-[6px] rounded-[6px] bg-surface-hover border border-border cursor-pointer hover:border-muted"
      }
      onClick={() => props.toggle()}
    >
      <div class="text-[13px] text-foreground whitespace-nowrap">{props.value}</div>
      <div class="text-[10px] text-muted">{props.open ? "▲" : "▼"}</div>
    </div>
  );
}

function MenuList(props: { options: { value: string; label: string }[]; selected: string; pick: (value: string) => void }) {
  return (
    <div class="flex flex-col py-[4px] bg-background">
      {props.options.map((option) => (
        <div
          key={option.value}
          class="flex flex-row items-center gap-[8px] h-[28px] px-[12px] cursor-pointer hover:bg-accent hover:text-accent-foreground"
          onClick={() => props.pick(option.value)}
        >
          <div class="w-[14px] text-[12px]">{option.value === props.selected ? "✓" : ""}</div>
          <div class="text-[13px]">{option.label}</div>
        </div>
      ))}
      <Divider />
    </div>
  );
}

function Segmented(props: { options: { value: string; label: string }[]; selected: string; pick: (value: string) => void }) {
  return (
    <div class="flex flex-row p-[2px] gap-[2px] rounded-[7px] bg-surface-hover">
      {props.options.map((option) => (
        <div
          key={option.value}
          class={
            option.value === props.selected
              ? "flex items-center justify-center min-w-[64px] h-[22px] px-[10px] rounded-[5px] bg-background shadow-sm text-[12px] font-medium text-foreground"
              : "flex items-center justify-center min-w-[64px] h-[22px] px-[10px] rounded-[5px] text-[12px] text-muted cursor-pointer hover:text-foreground"
          }
          onClick={() => props.pick(option.value)}
        >
          {option.label}
        </div>
      ))}
    </div>
  );
}

function Switch(props: { on: boolean }) {
  return (
    <div
      class={
        props.on
          ? "flex flex-row items-center justify-end w-[32px] h-[18px] p-[2px] rounded-full bg-accent cursor-pointer"
          : "flex flex-row items-center justify-start w-[32px] h-[18px] p-[2px] rounded-full bg-border cursor-pointer"
      }
    >
      <div class="w-[14px] h-[14px] rounded-full bg-[#ffffff] shadow-sm" />
    </div>
  );
}

function TextButton(props: { label: string; tap: () => void; tone?: "accent" | "danger" | "muted"; center?: boolean; divider?: boolean }) {
  const color = props.tone === "danger" ? "text-danger" : props.tone === "muted" ? "text-muted" : "text-accent";
  return (
    <div class="flex flex-col">
      <div
        class={`flex flex-row items-center min-h-[36px] px-[12px] cursor-pointer hover:bg-surface-hover ${props.center ? "justify-center" : ""}`}
        onClick={() => props.tap()}
      >
        <div class={`text-[13px] ${color}`}>{props.label}</div>
      </div>
      {props.divider === false ? null : <Divider />}
    </div>
  );
}

function Header(props: { title: string; back?: () => void }) {
  return (
    <div class="flex flex-row items-center gap-[8px] h-[44px] px-[12px] shrink-0">
      {props.back ? (
        <div
          class="flex items-center justify-center w-[28px] h-[28px] rounded-[6px] text-[18px] text-muted cursor-pointer hover:bg-surface-hover hover:text-foreground"
          onClick={() => props.back?.()}
        >
          ‹
        </div>
      ) : null}
      <div class="flex-1 min-w-0 text-[13px] font-semibold text-foreground truncate">{props.title}</div>
      <div
        class="flex items-center justify-center w-[28px] h-[28px] rounded-[6px] text-[15px] text-muted cursor-pointer hover:bg-surface-hover hover:text-foreground"
        onClick={() => void closeSettings()}
      >
        ✕
      </div>
    </div>
  );
}

export default function LoupePanel(_props: {}, cx: ViewContext<{}>) {
  const [settings, setSettings] = cx.useState<Settings>(() => normalize(null));
  const [menu, setMenu] = cx.useState<Menu>(null);
  const [screen, setScreen] = cx.useState<Screen>(null);
  const [confirm, setConfirm] = cx.useState<Confirm>(null);
  const loaded = cx.useRef<boolean>(false);

  if (!loaded.current) {
    loaded.current = true;
    loadSettings()
      .then((value) => setSettings(value))
      .catch(() => {});
  }

  const change = (patch: Partial<Settings>) => {
    const next = normalize({ ...settings, ...patch });
    setSettings(next);
    saveSettings(next).catch(() => {});
  };

  const changeList = (key: ListKey, list: QuickAction[]) => change({ [key]: list } as Partial<Settings>);

  const updateAction = (key: ListKey, id: string, patch: Partial<QuickAction>) =>
    changeList(key, settings[key].map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const moveAction = (key: ListKey, id: string, delta: number) => {
    const list = [...settings[key]];
    const index = list.findIndex((item) => item.id === id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(target, 0, item);
    changeList(key, list);
  };

  const addAction = (key: ListKey) => {
    const fresh: QuickAction = { id: newActionId(), name: "New Command", kind: "prompt", template: "" };
    changeList(key, [...settings[key], fresh]);
    setScreen({ list: key, id: fresh.id });
  };

  const runConfirm = () => {
    const current = confirm;
    setConfirm(null);
    if (!current) return;
    if (current.kind === "reset") {
      changeList(current.list, current.list === "textActions" ? defaultTextActions() : defaultAreaActions());
    } else {
      changeList(current.list, settings[current.list].filter((item) => item.id !== current.id));
      setScreen(null);
    }
  };

  const modal = (
    <Modal
      open={confirm !== null}
      title={confirm?.kind === "delete" ? "Delete this command?" : "Restore default commands?"}
      message={
        confirm?.kind === "delete"
          ? "It disappears from the Loupe bar. You can't undo this."
          : `Your ${confirm ? LIST_TITLES[confirm.list].toLowerCase() : "commands"} are replaced with the defaults. You can't undo this.`
      }
      confirmLabel={confirm?.kind === "delete" ? "Delete" : "Restore"}
      cancelLabel="Cancel"
      destructive={true}
      onConfirm={runConfirm}
      onCancel={() => setConfirm(null)}
      onDismiss={() => setConfirm(null)}
    />
  );

  const editing = screen ? settings[screen.list].find((item) => item.id === screen.id) ?? null : null;

  if (screen && editing) {
    const list = settings[screen.list];
    const index = list.findIndex((item) => item.id === editing.id);
    return (
      <div class="flex flex-col size-full bg-background text-foreground">
        <Header title={editing.name.trim() || "Untitled Command"} back={() => setScreen(null)} />
        <div class="flex flex-col flex-1 min-h-0 gap-[20px] px-[12px] pb-[24px] overflow-y-scroll">
          <Group title="Command">
            <Row label="Name">
              <div class="w-[60%]">
                <TextInput
                  placeholder="Name shown in the bar"
                  value={editing.name}
                  onChange={(value: string) => updateAction(screen.list, editing.id, { name: value })}
                />
              </div>
            </Row>
            <Row label="Action" divider={false}>
              <Segmented
                options={(["prompt", "url", "copy"] as ActionKind[]).map((kind) => ({ value: kind, label: KIND_LABELS[kind] }))}
                selected={editing.kind}
                pick={(value) => updateAction(screen.list, editing.id, { kind: value as ActionKind })}
              />
            </Row>
          </Group>
          {editing.kind === "copy" ? (
            <div class="px-[4px] text-[11px] leading-snug text-muted">{KIND_FOOTERS.copy}</div>
          ) : (
            <Group title={editing.kind === "url" ? "Link" : "Prompt"} footer={KIND_FOOTERS[editing.kind]}>
              <div class="px-[8px] py-[6px]">
                <TextInput
                  placeholder={editing.kind === "url" ? "https://www.google.com/search?q={text}" : "Rewrite this in a formal tone."}
                  value={editing.template}
                  onChange={(value: string) => updateAction(screen.list, editing.id, { template: value })}
                />
              </div>
            </Group>
          )}
          <Group title="Order">
            {index > 0 ? <TextButton label="Move Up" tap={() => moveAction(screen.list, editing.id, -1)} /> : null}
            {index < list.length - 1 ? (
              <TextButton label="Move Down" tap={() => moveAction(screen.list, editing.id, 1)} divider={false} />
            ) : (
              <div class="flex flex-row items-center min-h-[36px] px-[12px]">
                <div class="text-[13px] text-muted">Last in the bar</div>
              </div>
            )}
          </Group>
          <Group>
            <TextButton
              label="Delete Command…"
              tone="danger"
              center={true}
              divider={false}
              tap={() => setConfirm({ kind: "delete", list: screen.list, id: editing.id })}
            />
          </Group>
        </div>
        {modal}
      </div>
    );
  }

  const languageLabel = (LANGUAGES.find((item) => item.code === settings.language) ?? LANGUAGES[1]).label;

  const commands = (key: ListKey, footer: string) => {
    const list = settings[key];
    return (
      <Group title={LIST_TITLES[key]} footer={footer}>
        {list.length === 0 ? (
          <div class="flex flex-col">
            <div class="flex flex-row items-center min-h-[36px] px-[12px]">
              <div class="text-[13px] text-muted">No commands. The bar shows only the question field.</div>
            </div>
            <Divider />
          </div>
        ) : null}
        {list.map((action) => (
          <Row key={action.id} label={action.name.trim() || "Untitled Command"} tap={() => setScreen({ list: key, id: action.id })}>
            <div class="text-[12px] text-muted">{KIND_LABELS[action.kind]}</div>
            <div class="text-[15px] text-muted">›</div>
          </Row>
        ))}
        {list.length < MAX_ACTIONS ? <TextButton label="Add Command" tap={() => addAction(key)} /> : null}
        <TextButton label="Restore Defaults…" tone="muted" divider={false} tap={() => setConfirm({ kind: "reset", list: key })} />
      </Group>
    );
  };

  return (
    <div class="flex flex-col size-full bg-background text-foreground">
      <Header title="Loupe Settings" />
      <div class="flex flex-col flex-1 min-h-0 gap-[20px] px-[12px] pb-[24px] overflow-y-scroll">
        <Group
          title="General"
          footer={
            settings.provider === "codex"
              ? "Uses the Codex CLI with your ChatGPT plan. Luna answers fastest; Sol is more capable. Codex shows the answer once it's complete."
              : "Uses Claude Code with your Claude plan. Haiku answers fastest; Sonnet is more capable."
          }
        >
          <Row label="Assistant">
            <Segmented
              options={[
                { value: "claude", label: "Claude" },
                { value: "codex", label: "Codex" },
              ]}
              selected={settings.provider}
              pick={(value) => change({ provider: value as Provider })}
            />
          </Row>
          <Row label="Answer language">
            <PopUpButton value={languageLabel} open={menu === "language"} toggle={() => setMenu(menu === "language" ? null : "language")} />
          </Row>
          {menu === "language" ? (
            <MenuList
              options={LANGUAGES.map((item) => ({ value: item.code, label: item.label }))}
              selected={settings.language}
              pick={(value) => {
                setMenu(null);
                change({ language: value });
              }}
            />
          ) : null}
          <Row label="Model" divider={false}>
            {settings.provider === "codex" ? (
              <Segmented
                options={[
                  { value: "gpt-6-luna", label: "Luna" },
                  { value: "gpt-6.2-sol", label: "Sol" },
                ]}
                selected={settings.codexModel}
                pick={(value) => change({ codexModel: value as CodexModel })}
              />
            ) : (
              <Segmented
                options={(["haiku", "sonnet"] as Model[]).map((model) => ({ value: model, label: model === "haiku" ? "Haiku" : "Sonnet" }))}
                selected={settings.model}
                pick={(value) => change({ model: value as Model })}
              />
            )}
          </Row>
        </Group>
        <Group title="Page" footer="Press the shortcut key twice, then draw around anything on the page.">
          <Row label="Circle shortcut">
            <PopUpButton
              value={`${KEY_LABELS[settings.hotkey]} twice`}
              open={menu === "hotkey"}
              toggle={() => setMenu(menu === "hotkey" ? null : "hotkey")}
            />
          </Row>
          {menu === "hotkey" ? (
            <MenuList
              options={HOTKEYS.map((key) => ({ value: key, label: KEY_LABELS[key] }))}
              selected={settings.hotkey}
              pick={(value) => {
                setMenu(null);
                change({ hotkey: value as Hotkey });
              }}
            />
          ) : null}
          <Row label="Show dot on text selection" divider={false} tap={() => change({ selectionBar: !settings.selectionBar })}>
            <Switch on={settings.selectionBar} />
          </Row>
        </Group>
        {commands("textActions", "Shown when you click the dot next to selected text.")}
        {commands("areaActions", "Shown after you circle part of the page. The assistant also sees a screenshot of the area.")}
      </div>
      {modal}
    </div>
  );
}
