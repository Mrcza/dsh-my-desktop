/**
 * Verified DeepSeek Harness (`^0.3.0-rc.1`) browser client service, hook, and
 * slot prop interfaces consumed by `dsh-my-desktop`.
 *
 * Every signature below is verified directly against `/packages/client/` and
 * `/packages/api/` in deepseek-harness so all client modules stay strictly typed
 * with zero `any` and full testability.
 */
import type React from 'react'
import type {
  BindingIssue,
  MyDesktopWidgetsService,
  NormalizedBinding,
  ShortcutBinding,
  ShortcutEditOp,
  ShortcutPlatform,
  ShortcutProfile,
  ShortcutRuntime,
} from '../shared/types.ts'

// ---------------------------------------------------------------------------
// Shared reactive primitives & locale helpers
// ---------------------------------------------------------------------------

/** Translation callback bound to a locale namespace. */
export type TranslateFn = (key: string, params?: Record<string, string | number>) => string

/** Literal string or locale-keyed map returned in DSH package metadata. */
export type LocalizedText = string | { readonly en: string; readonly [locale: string]: string }

/** Minimal snapshot observable matching `@deepseek-ai/dsh-client-store`. */
export interface ObservableSnapshot<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

/** Framework selector hook bound to an observable snapshot source. */
export type SnapshotSelectorHook<T> = <Selected = T>(
  selector: (snapshot: T) => Selected,
  equal?: (left: Selected, right: Selected) => boolean,
) => Selected

/** Optional-scope selector hook returning `undefined` when no Session is bound. */
export type MaybeSnapshotSelectorHook<T> = <Selected = T>(
  selector: (snapshot: T) => Selected,
  equal?: (left: Selected, right: Selected) => boolean,
) => Selected | undefined

// ---------------------------------------------------------------------------
// Slots & Factories (`@deepseek-ai/dsh-client-ui-slots` + `ui-renderer`)
// ---------------------------------------------------------------------------

/** Dynamic label stored on a list slot entry. */
export type DshSlotLabel = string | (() => string)

/** Stored entry returned by `ctx.slots.entries(key)` and `ctx.slots.entriesOfSlot(key)`. */
export interface DshSlotStoredEntry {
  readonly component: unknown
  readonly options: {
    readonly key?: string
    readonly id?: string
    readonly order?: number
    readonly label?: DshSlotLabel
    readonly priority?: number
  }
  readonly registrant?: string
  /** Owning npm package name stamped by `SlotRegistry`, when registered from a Loader entry. */
  readonly module?: string
}

/** Dispatch options for `props.renderSlot(...)`. */
export interface RenderSlotOpts {
  readonly entryKey?: string
  readonly only?: string
  readonly fallback?: React.ReactNode
  readonly hookContext?: unknown
}

/** Framework-bound child-slot renderer passed to slot components declaring `children`. */
export type RenderSlotFn = (
  name: string,
  ownerProps: Record<string, unknown>,
  opts?: RenderSlotOpts,
) => React.ReactNode

/** Framework-bound reusable factory renderer passed to every slot component. */
export type RenderFactorySlotFn = (
  name: string,
  props: Record<string, unknown>,
  options?: {
    readonly slots?: Readonly<Record<string, unknown>>
    readonly fallback?: React.ReactNode
  },
) => React.ReactNode

/** `ctx.slots` service contract (`packages/client/ui-renderer/src/client/registry.ts`). */
export interface DshSlotsService {
  inject(slotName: string, factory: () => (() => void) | Iterable<() => void>): () => void
  register(options: Record<string, unknown>, component: unknown): () => void
  entries(slotName: string): readonly DshSlotStoredEntry[]
  entriesOfSlot(slotName: string): readonly DshSlotStoredEntry[]
  subscribe(slotName: string, listener: () => void): () => void
  getVersion(slotName: string): number
  onEntryError(
    listener: (
      key: string,
      registration: DshSlotStoredEntry | { readonly name: string },
      error: unknown,
      info: { readonly abdicated: boolean },
    ) => void,
  ): () => void
}

// ---------------------------------------------------------------------------
// Layout (`@deepseek-ai/dsh-client-ui-layout`)
// ---------------------------------------------------------------------------

/** Root panel navigation snapshot (`usePanelInfo`). */
export interface DshPanelInfo {
  /** Active central panel ID, or `null` when showing the main Conversation. */
  readonly activePanelId: string | null
}

/** `ctx.layout` service contract (`packages/client/ui-layout/src/client/service.ts`). */
export interface DshLayoutService {
  readonly panelInfo: ObservableSnapshot<DshPanelInfo>
  selectPanel(panelId: string | null): void
  beginNavigation(): AbortSignal
  toggleSidebar(): void
}

// ---------------------------------------------------------------------------
// ConfigForms (`@deepseek-ai/dsh-client-ui-settings`)
// ---------------------------------------------------------------------------

/** Synced state of one Host settings namespace. */
export interface DshConfigFormSnapshot<T> {
  readonly status: 'loading' | 'ready' | 'unavailable'
  readonly value: T | undefined
  readonly base: unknown
  readonly user: unknown
  readonly revision: number | undefined
  readonly writable: boolean
}

/** One settings-path mutation op for `ConfigForm.mutate`. */
export type DshSettingsPathOp =
  | { readonly op: 'set'; readonly path: readonly string[]; readonly value: unknown }
  | { readonly op: 'unset'; readonly path: readonly string[] }

/** Live Host Config handle returned by `ctx.configForms.get(namespace)`. */
export interface DshConfigFormHandle<T extends object> {
  getSnapshot(): DshConfigFormSnapshot<T>
  subscribe(listener: () => void): () => void
  set(field: keyof T & string, value: unknown): Promise<boolean>
  unset(field: keyof T & string): Promise<boolean>
  mutate(ops: readonly DshSettingsPathOp[], expectedRevision?: number): Promise<boolean>
}

/** `ctx.configForms` service contract. */
export interface DshConfigFormsService {
  get<T extends object>(namespace: string): DshConfigFormHandle<T>
}

// ---------------------------------------------------------------------------
// Locale (`@deepseek-ai/dsh-client-locale`)
// ---------------------------------------------------------------------------

/** Active locale snapshot from `ctx.locale.getSnapshot()`. */
export interface DshLocaleSnapshot {
  readonly active: string
  readonly locales: readonly { readonly id: string; readonly label: string; readonly fallback?: string }[]
  readonly revision: number
}

/** `ctx.locale` service contract (`packages/client/locale/src/client/index.ts`). */
export interface DshLocaleService {
  register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void
  bind(namespace: string): TranslateFn
  getLocale(): DshLocaleSnapshot
  getSnapshot(): DshLocaleSnapshot
  subscribe(listener: () => void): () => void
  resolveText(text: LocalizedText): string
}

// ---------------------------------------------------------------------------
// Theme (`@deepseek-ai/dsh-client-ui-theme`)
// ---------------------------------------------------------------------------

/** Active resolved theme definition. */
export interface DshThemeDefinition {
  readonly id: string
  readonly colorScheme: 'light' | 'dark'
  readonly tokens: Readonly<Record<string, string>>
}

/** Immutable theme snapshot exposed via `useTheme` and `ctx.theme.getTheme()`. */
export interface DshThemeSnapshot {
  readonly preference: string
  readonly active: DshThemeDefinition
  readonly themes: readonly DshThemeDefinition[]
  readonly revision: number
}

/** `ctx.theme` service contract. */
export interface DshThemeService {
  getTheme(): DshThemeSnapshot
}

// ---------------------------------------------------------------------------
// Shortcuts (`@deepseek-ai/dsh-client-shortcuts`)
// ---------------------------------------------------------------------------

export type DshShortcutRegion = 'page' | 'editable' | 'terminal'

export interface DshShortcutContext {
  readonly source?: 'keyboard' | 'menu' | 'iframe' | 'webview'
  readonly region: DshShortcutRegion
  readonly modal: string | null
  readonly target: Element | null
}

export type DshShortcutResolution =
  | { readonly status: 'handled'; run(): void }
  | { readonly status: 'blocked'; readonly reason: string }
  | { readonly status: 'pass' }

export interface DshShortcutCommand {
  readonly id: string
  readonly label: () => string
  readonly aliases: readonly string[]
  readonly defaults: Readonly<Partial<Record<ShortcutProfile, ShortcutBinding>>>
  readonly regions: readonly DshShortcutRegion[]
  readonly modals: readonly string[]
  resolve(context: DshShortcutContext): DshShortcutResolution
}

export interface DshShortcutCatalogEntry {
  readonly id: string
  readonly label: string
  readonly aliases: readonly string[]
  readonly keys: readonly string[]
  readonly aria: string | undefined
  readonly binding: NormalizedBinding | null
  readonly modified: boolean
  readonly conflicts: readonly string[]
  readonly issue: BindingIssue | null
}

export interface DshShortcutFixedCatalogEntry {
  readonly id: string
  readonly label: string
  readonly keys: readonly string[]
  readonly bindings: readonly NormalizedBinding[]
  readonly group: 'application' | 'input' | 'menus' | 'approval'
}

export interface DshShortcutConfigSnapshot {
  readonly revision: string
  readonly sequence: number
  readonly status: 'loading' | 'ready' | 'unreadable'
  readonly error: 'read' | 'invalid' | 'future' | null
  readonly usingDefaults: boolean
}

export interface DshShortcutSaveResult {
  readonly status: 'saved' | 'stale' | 'unreadable' | 'write-failed' | 'not-ready' | 'conflict'
  readonly snapshot: DshShortcutConfigSnapshot
  readonly issue?: BindingIssue
  readonly conflicts?: readonly string[]
}

export interface DshDescribedBinding {
  readonly binding: NormalizedBinding | null
  readonly keys: readonly string[]
  readonly issue: BindingIssue | null
  readonly conflicts: readonly string[]
}

/** `ctx.shortcuts` service contract (`packages/client/shortcuts/src/client/types.ts`). */
export interface DshShortcutsService {
  readonly runtime: ShortcutRuntime
  readonly platform: ShortcutPlatform
  readonly catalog: ObservableSnapshot<readonly DshShortcutCatalogEntry[]>
  readonly config: ObservableSnapshot<DshShortcutConfigSnapshot>
  readonly fixedCatalog: ObservableSnapshot<readonly DshShortcutFixedCatalogEntry[]>
  describeBinding(binding: ShortcutBinding | null): DshDescribedBinding
  edit(edit: ShortcutEditOp, revision: string): Promise<DshShortcutSaveResult>
  recording(active: boolean): Promise<void>
  register(command: DshShortcutCommand): () => void
}

// ---------------------------------------------------------------------------
// Sessions, Workspaces & Embedded Conversation
// ---------------------------------------------------------------------------

/** Row in `useSessions(s => s.byId[id])`. */
export interface DshSessionSummary {
  readonly id: string
  readonly title?: string
  readonly displayTitle: string
  readonly cwd?: string
  readonly parentId?: string
  readonly running: boolean
  readonly blank: boolean
  readonly updatedAt: number
  readonly retainedBy: Readonly<Record<string, number | undefined>>
}

/** Snapshot returned by `useSessions` and `ctx.sessions.list`. */
export interface DshSessionListState {
  readonly ids: readonly string[]
  readonly byId: Readonly<Record<string, DshSessionSummary | undefined>>
  readonly phase: 'pending' | 'ready' | 'error' | string
  readonly state?: 'idle' | 'loading' | 'error'
  readonly error?: unknown
}

/** Minimal question item shape used to detect approval-intent questions (e.g. CUA app access). */
export interface DshSessionPendingQuestionItem {
  readonly id?: string
  readonly intent?: {
    readonly kind?: string
  }
}

/** Pending user interaction published on a Session by `ui-approval` / `ui-question` / `plan-review`. */
export interface DshSessionPendingInteraction {
  readonly key: string
  readonly kind: string
  readonly sessionId: string
  readonly toolName?: string
  readonly reason?: string
  readonly questions?: readonly DshSessionPendingQuestionItem[]
}

/** Unified UI status for one Session from `useSessionStatus` (`@deepseek-ai/dsh-client-ui-session`). */
export interface DshSessionStatus {
  readonly running: boolean | undefined
  readonly pendingInteraction: DshSessionPendingInteraction | undefined
  readonly completionUnread: boolean
}

/** Current UI status map indexed by Session ID. */
export type DshSessionStatusSnapshot = ReadonlyMap<string, DshSessionStatus>

/** Optional `ctx.get('uiSession')` service slice exposing `sessionStatus`. */
export interface DshUiSessionService {
  readonly sessionStatus: ObservableSnapshot<DshSessionStatusSnapshot>
}

/** Snapshot returned by `useSession` inside a `session` / `session-maybe` scope. */
export interface DshSessionSnapshot {
  readonly sessionId: string
  readonly pendingSubmissions?: readonly { readonly requestId: string; readonly text: string }[]
  readonly running: boolean
  readonly blank: boolean
  readonly openState?: 'cold' | 'loading' | 'open' | 'error'
  readonly promptAttempted?: boolean
  readonly awaitingFirstTurn?: boolean
}

/** Input state slice exposed via `useInput` inside `conversation` scope. */
export interface DshInputState {
  readonly text?: string
  readonly draft?: { readonly text?: string }
  readonly attachments?: readonly unknown[]
  readonly submitting?: boolean
}

/** Materialized Session binding held by a `DshSessionReference`. */
export interface DshSessionBinding {
  readonly sessionId: string
  readonly session: ObservableSnapshot<DshSessionSnapshot>
}

/** Retained reference to a Client Session generation; MUST be released on cleanup. */
export interface DshSessionReference {
  readonly sessionId: string
  readonly binding: DshSessionBinding
  readonly ready: Promise<DshSessionBinding>
  release(): void
}

/** `ctx.sessions` service contract (`packages/api/session-controller/src/client/contract/sessions.ts`). */
export interface DshSessionsClientService {
  readonly list: ObservableSnapshot<DshSessionListState>
  retain(
    target: string,
    options: {
      readonly source: string
      readonly connection?: boolean
      readonly facets?: { readonly conversation?: true }
      readonly signal?: AbortSignal
    },
  ): DshSessionReference
  create(opts?: {
    readonly workspaceId?: string
    readonly cwd?: string
    readonly sessionId?: string
    readonly agentPreset?: string
  }): Promise<string>
  binding(sessionId: string): DshSessionBinding | undefined
}

/** One Workspace record returned by `useWorkspaces` and `ctx.workspaces.list`. */
export interface DshWorkspaceView {
  readonly workspaceId: string
  readonly path: string
  readonly title: string
  readonly sessionIds: readonly string[]
  readonly createdAt: string
  readonly updatedAt: string
}

/** Snapshot returned by `useWorkspaces` and `ctx.workspaces.list`. */
export interface DshWorkspaceSnapshot {
  readonly items: readonly DshWorkspaceView[]
  readonly archivedSessionIds: readonly string[]
  readonly pinnedSessionIds: readonly string[]
  readonly state: 'idle' | 'loading' | 'error'
  readonly phase: 'pending' | 'ready' | 'error' | string
}

/** `ctx.workspaces` service contract. */
export interface DshWorkspacesClientService {
  readonly list: ObservableSnapshot<DshWorkspaceSnapshot>
}

/** `ctx.uiWorkspace` service contract (`packages/client/ui-workspace/src/client/navigation.ts`). */
export interface DshUiWorkspaceService {
  openSession(target: string): void
  openWorkspace(
    workspaceId: string,
    beforeOpen?: (sessionId: string) => void,
    options?: { readonly agentPreset?: string },
  ): Promise<void>
  /** Reuse or create a Workspace's blank Session WITHOUT navigating away from MyDesktop. */
  connectWorkspace(
    workspaceId: string,
    options?: { readonly agentPreset?: string },
  ): Promise<string>
  startSession(workspaceId?: string): void
  pickDirectory(): Promise<string | null>
}

/** Props of the framework-supplied `SessionProvider` component. */
export interface DshSessionAreaProps {
  /** Pass `undefined` explicitly to establish an absent session-maybe scope. */
  readonly session?: DshSessionReference | undefined
  /** Rendered when `binding.key === undefined` (e.g. zero workspaces yet). */
  readonly empty?: (() => React.ReactNode) | undefined
  readonly children: React.ReactNode
}

/** Framework `SessionProvider` injected when a registration declares a non-root child slot. */
export type SessionProviderComponent = (props: DshSessionAreaProps) => React.ReactNode

/** `onWorkspaceSelected` callback signature required by the `conversation.content` Factory. */
export type WorkspaceSelectedHandler = (
  workspaceId: string,
  adopt: (sessionId: string) => void,
) => Promise<void>

// ---------------------------------------------------------------------------
// Plugin Manager Remote & Navigation (`ui-plugin-manager`)
// ---------------------------------------------------------------------------

/** Localized plugin display metadata from `BundleInfo.meta`. */
export interface DshPluginLocalizedMeta {
  readonly title?: LocalizedText
  readonly description?: LocalizedText
  /** Base64 image data URL (`data:image/...`), render via `<img src={icon}>`. */
  readonly icon?: string
  readonly error?: string
}

/** One row declared by a bundle's `cordis.patch.yml`. */
export interface DshBundleRowInfo {
  readonly rowId: string
  readonly moduleName: string
  readonly meta?: DshPluginLocalizedMeta
  readonly entryId?: string
}

/** One installed/shipped bundle returned by `ctx.remote.pluginManager.listBundles()`. */
export interface DshBundleInfo {
  readonly name: string
  readonly official: boolean
  readonly availability: 'installation' | 'profile' | 'missing'
  readonly version?: string
  readonly description?: string
  readonly meta?: DshPluginLocalizedMeta
  readonly enabled: boolean
  readonly installed: boolean
  readonly rows: readonly DshBundleRowInfo[]
  readonly overrides: readonly string[]
}

/** Standard generated Remote result envelope. */
export type DshRemoteResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code?: string; readonly message?: string } }

/** Optional `ctx.remote.pluginManager` namespace. */
export interface DshPluginManagerRemote {
  listBundles(options?: { readonly names?: readonly string[] }): Promise<DshRemoteResult<readonly DshBundleInfo[]>>
}

/** Optional `ctx.remote` client service slice consumed by MyDesktop. */
export interface DshRemoteClientService {
  readonly pluginManager?: DshPluginManagerRemote
  $on(event: string, listener: (...args: unknown[]) => void): () => void
}

/** Minimal entry record exposed by rc.4 `ClientModuleLoader.manifest` / `entries`. */
export interface DshClientModuleEntry {
  readonly id?: string
  readonly name?: string
  readonly packageName?: string
  readonly moduleName?: string
  readonly enabled?: boolean
}

/** Optional `ctx.get('modules')` client module loader service (aligned with rc.4 `ClientModuleLoader`). */
export interface DshClientModulesService {
  readonly loadCache?: ReadonlyMap<string, unknown>
  readonly activeRecords?: ReadonlyMap<string, unknown> | readonly unknown[]
  readonly manifest?:
    | readonly DshClientModuleEntry[]
    | ReadonlyMap<string, DshClientModuleEntry>
    | Readonly<Record<string, unknown>>
  readonly entries?:
    | readonly DshClientModuleEntry[]
    | ReadonlyMap<string, DshClientModuleEntry>
    | Readonly<Record<string, unknown>>
  readonly importError?: ReadonlyMap<string, unknown> | Readonly<Record<string, unknown>>
  subscribeModules?(listener: () => void): () => void
}

/** Optional `ctx.get('pluginNavigation')` service (`packages/client/ui-plugin-manager/src/client/index.ts`). */
export interface DshPluginNavigationService {
  openBundle(packageName: string): void
  openItem(id: string): void
  openList(): void
}

// ---------------------------------------------------------------------------
// Client Cordis Context & Composed Slot Component Props
// ---------------------------------------------------------------------------

/**
 * Cordis Client Context for `dsh-my-desktop`.
 * Services listed in `export const inject` (`slots`, `locale`, `configForms`, `layout`, `theme`)
 * are safe to read directly; ALL optional services MUST be read via `ctx.get(...)`
 * because Cordis's ReflectService Proxy throws on undeclared direct property reads.
 */
export interface DshClientContext {
  effect(fn: () => void | (() => void | Promise<void>), label?: string): () => void | Promise<void>
  on(event: string, listener: (...args: unknown[]) => void): () => void
  inject(deps: readonly string[], callback: (ctx: DshClientContext) => void): () => void
  provide(name: string, value: unknown): void
  readonly reflect: {
    provide(name: string, value: unknown): () => void | Promise<void>
  }
  get(name: 'slots'): DshSlotsService | undefined
  get(name: 'locale'): DshLocaleService | undefined
  get(name: 'configForms'): DshConfigFormsService | undefined
  get(name: 'layout'): DshLayoutService | undefined
  get(name: 'theme'): DshThemeService | undefined
  get(name: 'shortcuts'): DshShortcutsService | undefined
  get(name: 'sessions'): DshSessionsClientService | undefined
  get(name: 'uiSession'): DshUiSessionService | undefined
  get(name: 'workspaces'): DshWorkspacesClientService | undefined
  get(name: 'uiWorkspace'): DshUiWorkspaceService | undefined
  get(name: 'remote'): DshRemoteClientService | undefined
  get(name: 'modules'): DshClientModulesService | undefined
  get(name: 'pluginNavigation'): DshPluginNavigationService | undefined
  get(name: 'myDesktopWidgets'): MyDesktopWidgetsService | undefined
  get<T = unknown>(name: string): T | undefined
  readonly slots: DshSlotsService
  readonly locale: DshLocaleService
  readonly configForms: DshConfigFormsService
  readonly layout: DshLayoutService
  readonly theme: DshThemeService
  readonly shortcuts?: DshShortcutsService
}

/** Global standard props delivered to every DSH slot component. */
export interface DshGlobalStandardProps {
  readonly useTheme?: SnapshotSelectorHook<DshThemeSnapshot>
  readonly useSessions?: SnapshotSelectorHook<DshSessionListState>
  readonly useSessionStatus?: SnapshotSelectorHook<DshSessionStatusSnapshot>
  readonly useWorkspaces?: SnapshotSelectorHook<DshWorkspaceSnapshot>
  readonly usePanelInfo?: SnapshotSelectorHook<DshPanelInfo>
  readonly renderFactorySlot?: RenderFactorySlotFn
}

/** Props received by MyDesktop's `main` (`key: 'my-desktop'`) slot component. */
export interface DshMainSlotProps extends DshGlobalStandardProps {
  readonly t?: TranslateFn
  readonly renderSlot?: RenderSlotFn
  readonly SessionProvider?: SessionProviderComponent
}

/** Props received by MyDesktop's `settings.section` (`id: 'my-desktop'`) slot component. */
export interface DshSettingsSectionSlotProps extends DshGlobalStandardProps {
  readonly t?: TranslateFn
  readonly close?: () => void
}

/** Public composer input action surface injected into `session-maybe` slots. */
export interface DshInputActions {
  readonly setDraft?: (text: string) => void
}

/** Props received by MyDesktop's `my-desktop.composer` (`scope: 'session-maybe'`) slot component. */
export interface DshComposerSlotProps extends DshGlobalStandardProps {
  readonly sessionId?: string
  readonly useSession?: MaybeSnapshotSelectorHook<DshSessionSnapshot>
  readonly useInput?: MaybeSnapshotSelectorHook<DshInputState>
  readonly inputActions?: DshInputActions
  readonly onWorkspaceSelected: WorkspaceSelectedHandler
  readonly onDraftChange?: (text: string) => void
  readonly onSessionSubmitted?: (sessionId: string) => void
}
