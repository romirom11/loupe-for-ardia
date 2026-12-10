import type { ViewContext } from "ardia/ui";
import { Animated, Modal, TextInput } from "ardia/widgets";
import { HOTKEYS, LANGUAGES, MAX_ACTIONS, defaultAreaActions, defaultTextActions, newActionId, normalize } from "./prompt";
import type { ActionKind, BarStyle, CodexModel, Hotkey, Model, Provider, QuickAction, Settings } from "./prompt";
import { ICONS, iconImage } from "./icons";
import { loadSettings, saveSettings } from "./store";
import { closeSettings } from "./dock";

type ListKey = "textActions" | "areaActions";
type MenuId = "language" | "hotkey";
type MenuState = { id: MenuId; shown: boolean } | null;
type Confirm = { kind: "reset"; list: ListKey } | { kind: "delete"; list: ListKey; id: string } | null;
type Screen = { list: ListKey; id: string } | null;
type Option = { value: string; label: string };

const TITLE_H = 18;
const TITLE_GAP = 6;
const ROW_H = 36;
const DIVIDER_H = 1;
const MENU_ROW_H = 26;
const SEGMENT_W = 72;
const FADE_MS = 140;
const ICON_TINT = "#8e8e93";
const ICON_ON_ACCENT = "#ffffff";

const GENERAL_ROWS = { assistant: 0, model: 1, language: 2, hotkey: 3, dot: 4 };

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

function rowBottom(index: number): number {
  return TITLE_H + TITLE_GAP + 1 + index * (ROW_H + DIVIDER_H) + ROW_H;
}

function Group(props: { title?: string; footer?: string; children?: unknown }) {
  return (
    <div class="flex flex-col gap-[6px]">
      {props.title ? (
        <div class="flex flex-row items-end h-[18px] px-[4px] text-[12px] font-semibold text-muted">{props.title}</div>
      ) : null}
      <div class="flex flex-col rounded-[10px] bg-surface border border-border overflow-hidden">{props.children}</div>
      {props.footer ? <div class="px-[4px] text-[11px] leading-snug text-muted">{props.footer}</div> : null}
    </div>
  );
}

function Divider() {
  return <div class="h-[1px] ml-[12px] bg-border" />;
}

function Glyph(props: { id: string; color?: string; size?: number }) {
  const size = props.size ?? 16;
  const src = iconImage(props.id, props.color ?? ICON_TINT);
  if (!src) return <div class={`w-[${size}px] h-[${size}px] shrink-0`} />;
  return <img src={src} class={`w-[${size}px] h-[${size}px] shrink-0`} />;
}

function IconPicker(props: { selected: string; pick: (id: string) => void }) {
  const tile = (id: string, on: boolean, content: unknown) => (
    <div
      key={id || "none"}
      class={
        on
          ? "flex items-center justify-center w-[32px] h-[32px] rounded-[7px] bg-accent"
          : "flex items-center justify-center w-[32px] h-[32px] rounded-[7px] cursor-pointer hover:bg-surface-hover"
      }
      onClick={() => props.pick(id)}
    >
      {content}
    </div>
  );
  return (
    <div class="flex flex-row flex-wrap gap-[4px] p-[8px]">
      {tile(
        "",
        props.selected === "",
        <div class={props.selected === "" ? "text-[11px] text-accent-foreground" : "text-[11px] text-muted"}>None</div>,
      )}
      {ICONS.map((icon) =>
        tile(
          icon.id,
          props.selected === icon.id,
          <Glyph id={icon.id} color={props.selected === icon.id ? ICON_ON_ACCENT : ICON_TINT} />,
        ),
      )}
    </div>
  );
}

function Row(props: { label: string; children?: unknown; tap?: () => void; divider?: boolean; inert?: boolean; icon?: string }) {
  const tap = props.inert ? undefined : props.tap;
  return (
    <div class="flex flex-col">
      <div
        class={
          tap
            ? "flex flex-row items-center gap-[12px] h-[36px] px-[12px] cursor-pointer hover:bg-surface-hover"
            : "flex flex-row items-center gap-[12px] h-[36px] px-[12px]"
        }
        onClick={tap ? () => tap() : undefined}
      >
        {props.icon !== undefined ? <Glyph id={props.icon} /> : null}
        <div class="flex-1 min-w-0 text-[13px] text-foreground truncate">{props.label}</div>
        {props.children}
      </div>
      {props.divider === false ? null : <Divider />}
    </div>
  );
}

function PopUpButton(props: { value: string; open: boolean; toggle: () => void; inert?: boolean }) {
  return (
    <div
      class={
        props.open
          ? "flex flex-row items-center gap-[6px] h-[24px] pl-[9px] pr-[7px] rounded-[6px] bg-background border border-accent cursor-pointer"
          : props.inert
            ? "flex flex-row items-center gap-[6px] h-[24px] pl-[9px] pr-[7px] rounded-[6px] bg-background border border-border"
            : "flex flex-row items-center gap-[6px] h-[24px] pl-[9px] pr-[7px] rounded-[6px] bg-background border border-border cursor-pointer hover:border-muted"
      }
      onClick={props.inert ? undefined : () => props.toggle()}
    >
      <div class="text-[13px] text-foreground whitespace-nowrap">{props.value}</div>
      <div class="flex flex-col items-center justify-center w-[8px] text-[7px] leading-none text-muted">
        <div>▲</div>
        <div>▼</div>
      </div>
    </div>
  );
}

function Segmented(props: { options: Option[]; selected: string; pick: (value: string) => void; inert?: boolean }) {
  const index = Math.max(
    0,
    props.options.findIndex((option) => option.value === props.selected),
  );
  return (
    <div class="relative flex flex-row p-[2px] rounded-[7px] bg-surface-hover">
      <Animated
        class="absolute rounded-[5px] bg-background shadow-sm"
        x={2 + index * SEGMENT_W}
        y={2}
        width={SEGMENT_W}
        height={22}
        easing="spring"
        stiffness={420}
        damping={34}
      />
      {props.options.map((option) => (
        <div
          key={option.value}
          class={
            option.value === props.selected
              ? "flex items-center justify-center w-[72px] h-[22px] text-[12px] font-medium text-foreground"
              : props.inert
                ? "flex items-center justify-center w-[72px] h-[22px] text-[12px] text-muted"
                : "flex items-center justify-center w-[72px] h-[22px] text-[12px] text-muted cursor-pointer hover:text-foreground"
          }
          onClick={props.inert ? undefined : () => props.pick(option.value)}
        >
          {option.label}
        </div>
      ))}
    </div>
  );
}

function Switch(props: { on: boolean }) {
  return (
    <div class={props.on ? "relative w-[32px] h-[18px] rounded-full bg-accent" : "relative w-[32px] h-[18px] rounded-full bg-border"}>
      <Animated
        class="absolute rounded-full bg-[#ffffff] shadow-sm"
        x={props.on ? 16 : 2}
        y={2}
        width={14}
        height={14}
        easing="spring"
        stiffness={520}
        damping={36}
      />
    </div>
  );
}

function TextButton(props: { label: string; tap: () => void; tone?: "accent" | "danger" | "muted"; center?: boolean; divider?: boolean; inert?: boolean }) {
  const color = props.tone === "danger" ? "text-danger" : props.tone === "muted" ? "text-muted" : "text-accent";
  return (
    <div class="flex flex-col">
      <div
        class={`flex flex-row items-center h-[36px] px-[12px] ${props.inert ? "" : "cursor-pointer hover:bg-surface-hover"} ${props.center ? "justify-center" : ""}`}
        onClick={props.inert ? undefined : () => props.tap()}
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

function DropdownMenu(props: { top: number; shown: boolean; options: Option[]; selected: string; pick: (value: string) => void; settle: () => void }) {
  return (
    <Animated
      class="absolute right-[24px] w-[190px] flex flex-col p-[5px] rounded-[9px] bg-elevated border border-border shadow-lg"
      y={props.shown ? props.top : props.top - 6}
      opacity={props.shown ? 1 : 0}
      easing="ease-out"
      durationMs={FADE_MS}
      onSettle={() => props.settle()}
    >
      {props.options.map((option) => (
        <div
          key={option.value}
          class="flex flex-row items-center gap-[6px] h-[26px] px-[8px] rounded-[5px] text-foreground cursor-pointer hover:bg-accent hover:text-accent-foreground"
          onClick={() => props.pick(option.value)}
        >
          <div class="w-[14px] text-[12px]">{option.value === props.selected ? "✓" : ""}</div>
          <div class="text-[13px] whitespace-nowrap">{option.label}</div>
        </div>
      ))}
    </Animated>
  );
}

export default function LoupePanel(_props: {}, cx: ViewContext<{}>) {
  const [settings, setSettings] = cx.useState<Settings>(() => normalize(null));
  const [menu, setMenu] = cx.useState<MenuState>(null);
  const [screen, setScreen] = cx.useState<Screen>(null);
  const [confirm, setConfirm] = cx.useState<Confirm>(null);
  const [shown, setShown] = cx.useState<number>(1);
  const loaded = cx.useRef<boolean>(false);
  const screenKey = cx.useRef<number>(0);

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

  const openMenu = (id: MenuId) => {
    if (menu && menu.id === id) {
      closeMenu();
      return;
    }
    setMenu({ id, shown: false });
    setTimeout(() => setMenu((current) => (current && current.id === id ? { id, shown: true } : current)), 16);
  };

  const closeMenu = () => {
    setMenu((current) => (current ? { id: current.id, shown: false } : null));
    setTimeout(() => setMenu((current) => (current && !current.shown ? null : current)), FADE_MS + 60);
  };

  const navigate = (next: Screen) => {
    setMenu(null);
    screenKey.current += 1;
    setShown(0);
    setScreen(next);
    setTimeout(() => setShown(1), 16);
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
    const fresh: QuickAction = { id: newActionId(), name: "New Command", kind: "prompt", template: "", icon: "sparkles" };
    changeList(key, [...settings[key], fresh]);
    navigate({ list: key, id: fresh.id });
  };

  const runConfirm = () => {
    const current = confirm;
    setConfirm(null);
    if (!current) return;
    if (current.kind === "reset") {
      changeList(current.list, current.list === "textActions" ? defaultTextActions() : defaultAreaActions());
    } else {
      changeList(current.list, settings[current.list].filter((item) => item.id !== current.id));
      navigate(null);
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

  const page = (title: string, body: unknown, back?: () => void) => (
    <div class="flex flex-col size-full bg-background text-foreground">
      <Header title={title} back={back} />
      <div class="flex flex-col flex-1 min-h-0 overflow-y-scroll">
        <Animated key={screenKey.current} class="relative flex flex-col" opacity={shown} easing="ease-out" durationMs={180}>
          {body}
        </Animated>
      </div>
      {modal}
    </div>
  );

  const editing = screen ? settings[screen.list].find((item) => item.id === screen.id) ?? null : null;

  if (screen && editing) {
    const list = settings[screen.list];
    const index = list.findIndex((item) => item.id === editing.id);
    return page(
      editing.name.trim() || "Untitled Command",
      <div class="flex flex-col gap-[20px] px-[12px] pb-[24px]">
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
        <Group
          title="Icon"
          footer={
            settings.barStyle === "names"
              ? "The bar shows names right now. Pick Icons or Both under Command bar in Loupe Settings to see icons."
              : settings.barStyle === "icons"
                ? "Shown in the bar. Hover over an icon to see the command's name. Without one, the bar shows sparkles."
                : "Shown in the bar next to the command's name."
          }
        >
          <IconPicker selected={editing.icon} pick={(id) => updateAction(screen.list, editing.id, { icon: id })} />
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
            <div class="flex flex-row items-center h-[36px] px-[12px]">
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
      </div>,
      () => navigate(null),
    );
  }

  const languageOptions: Option[] = LANGUAGES.map((item) => ({ value: item.code, label: item.label }));
  const hotkeyOptions: Option[] = HOTKEYS.map((key) => ({ value: key, label: KEY_LABELS[key] }));
  const languageLabel = (LANGUAGES.find((item) => item.code === settings.language) ?? LANGUAGES[1]).label;
  const codex = settings.provider === "codex";
  const inert = menu !== null;

  const commands = (key: ListKey, footer: string) => {
    const list = settings[key];
    return (
      <Group title={LIST_TITLES[key]} footer={footer}>
        {list.length === 0 ? (
          <div class="flex flex-col">
            <div class="flex flex-row items-center h-[36px] px-[12px]">
              <div class="text-[13px] text-muted">No commands. The bar shows only the question field.</div>
            </div>
            <Divider />
          </div>
        ) : null}
        {list.map((action) => (
          <Row key={action.id} inert={inert} icon={action.icon} label={action.name.trim() || "Untitled Command"} tap={() => navigate({ list: key, id: action.id })}>
            <div class="text-[12px] text-muted">{KIND_LABELS[action.kind]}</div>
            <div class="text-[15px] text-muted">›</div>
          </Row>
        ))}
        {list.length < MAX_ACTIONS ? <TextButton inert={inert} label="Add Command" tap={() => addAction(key)} /> : null}
        <TextButton inert={inert} label="Restore Defaults…" tone="muted" divider={false} tap={() => setConfirm({ kind: "reset", list: key })} />
      </Group>
    );
  };

  const menuLayer = menu ? (
    <div class="absolute top-[0px] left-[0px] right-[0px] bottom-[0px]">
      <div class="absolute top-[0px] left-[0px] right-[0px] bottom-[0px]" onClick={() => closeMenu()} />
      <DropdownMenu
        top={rowBottom(GENERAL_ROWS[menu.id]) - 4}
        shown={menu.shown}
        options={menu.id === "language" ? languageOptions : hotkeyOptions}
        selected={menu.id === "language" ? settings.language : settings.hotkey}
        pick={(value) => {
          closeMenu();
          change(menu.id === "language" ? { language: value } : { hotkey: value as Hotkey });
        }}
        settle={() => setMenu((current) => (current && !current.shown ? null : current))}
      />
    </div>
  ) : null;

  return page(
    "Loupe Settings",
    <div class="relative flex flex-col gap-[20px] px-[12px] pb-[24px]">
      <Group
        title="General"
        footer={
          codex
            ? "Uses the Codex CLI with your ChatGPT plan. Luna answers fastest; Sol is more capable. Codex shows the answer once it's complete. Press the circle shortcut twice, then draw around anything on the page."
            : "Uses Claude Code with your Claude plan. Haiku answers fastest; Sonnet is more capable. Press the circle shortcut twice, then draw around anything on the page."
        }
      >
        <Row label="Assistant">
          <Segmented
            options={[
              { value: "claude", label: "Claude" },
              { value: "codex", label: "Codex" },
            ]}
            selected={settings.provider}
            inert={inert}
            pick={(value) => change({ provider: value as Provider })}
          />
        </Row>
        <Row label="Model">
          {codex ? (
            <Segmented
              options={[
                { value: "gpt-6-luna", label: "Luna" },
                { value: "gpt-6.2-sol", label: "Sol" },
              ]}
              selected={settings.codexModel}
              inert={inert}
              pick={(value) => change({ codexModel: value as CodexModel })}
            />
          ) : (
            <Segmented
              options={(["haiku", "sonnet"] as Model[]).map((model) => ({ value: model, label: model === "haiku" ? "Haiku" : "Sonnet" }))}
              selected={settings.model}
              inert={inert}
              pick={(value) => change({ model: value as Model })}
            />
          )}
        </Row>
        <Row label="Answer language">
          <PopUpButton inert={inert} value={languageLabel} open={menu?.id === "language"} toggle={() => openMenu("language")} />
        </Row>
        <Row label="Circle shortcut">
          <PopUpButton inert={inert} value={`${KEY_LABELS[settings.hotkey]} twice`} open={menu?.id === "hotkey"} toggle={() => openMenu("hotkey")} />
        </Row>
        <Row label="Show dot on text selection" inert={inert} tap={() => change({ selectionBar: !settings.selectionBar })}>
          <Switch on={settings.selectionBar} />
        </Row>
        <Row label="Command bar" divider={false}>
          <Segmented
            options={[
              { value: "names", label: "Names" },
              { value: "icons", label: "Icons" },
              { value: "both", label: "Both" },
            ]}
            selected={settings.barStyle}
            inert={inert}
            pick={(value) => change({ barStyle: value as BarStyle })}
          />
        </Row>
      </Group>
      {commands("textActions", "Shown when you click the dot next to selected text.")}
      {commands("areaActions", "Shown after you circle part of the page. The assistant also sees a screenshot of the area.")}
      {menuLayer}
    </div>,
  );
}
