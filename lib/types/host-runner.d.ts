import { Context } from '@deepseek-ai/cordis';
import type { InvokeRemoteRequest, TypertGateway } from '@deepseek-ai/dsh-api-gateway';
import type { SessionSummary } from '@deepseek-ai/dsh-api-session-controller/types';
import type { CommandResult } from '@deepseek-ai/dsh-commands/types';
import type { Workspace } from '@deepseek-ai/dsh-workspace/types';
import type { ModelCatalogView } from './core/model-catalog.ts';
import type { ExecutionSummary, TaskRecord } from './core/tasks.ts';
import { type ExecutionFilePart, type ModelInfoResolver, type TaskBoardAttachmentStore } from './host/attachments.ts';
/**
 * Host services needed to validate a task's workspace before creating a
 * session, resolve the workspace an unpinned card runs in, and tell a reusable
 * conversation apart from an archived one.
 */
export interface TaskBoardWorkspaceRegistry {
    list(): readonly Workspace[];
    /**
     * The registry-global archive set, in archive order (issue #2068). A Session
     * in it cannot run a turn, so the reuse rule refuses it and the launch starts
     * a fresh conversation instead of settling as `blocked`.
     *
     * Optional: a deployment whose registry face does not report an archive set
     * offers no archive action to defend against, and reuse keeps its
     * pre-archive-set behavior.
     */
    archivedSessionIds?: readonly string[];
}
/**
 * The peer every gateway request names: derived from the public
 * `InvokeRemoteRequest` type so this package needs no direct dependency on
 * `@deepseek-ai/dsh-typert-protocol` for the shape.
 */
export type GatewayPeer = InvokeRemoteRequest['peer'];
interface GatewayRequest {
    namespace: string;
    method: string;
    args: Record<string, unknown>;
    peer: GatewayPeer;
    signal?: AbortSignal;
}
/**
 * Mint the in-process owner peer this plugin's Host calls speak for.
 *
 * The 0.2.1 gateway made `peer` mandatory on every request, and the
 * authorization layer reads only `peer.principal`: a principal of
 * `{ kind: 'owner' }` is how host-local code states that the call IS the local
 * user driving their own Host, so the gateway answers it directly instead of
 * running a remote-access decision (only non-owner principals are judged).
 * That is exactly the task board's position — it creates, renames, prompts,
 * and reads sessions as the Host itself, which before 0.2.1 was the implicit
 * privilege of every in-process caller. The board claims owner explicitly, and
 * only ever inside its own Host process: no wire field can set a principal,
 * and this plugin never forwards a browser-supplied one.
 *
 * `interactions` stays `'none'`: the board only invokes methods and opens the
 * short `session/follow` stream. The gateway's interactions check gates
 * exactly the forwarded-event endpoints (opening an event stream, answering a
 * waterfall), which this caller never touches; an `'answer'` peer would
 * additionally receive forwarded Host events, a capability the board neither
 * needs nor wants.
 *
 * The peer's signal aborts once `ctx` disposes, so streams opened for it end
 * with the plugin fiber, and `dispose()` is idempotent with racing calls
 * sharing one completion. The id carries no credential — the protocol fixes
 * `principal` as the only identity persisted in a session log — so a fresh
 * unique id per mount is sufficient.
 */
export declare function createOwnerPeer(ctx: Context): GatewayPeer;
interface SessionGateway {
    invoke(request: GatewayRequest): Promise<unknown>;
    stream?(request: GatewayRequest): Promise<AsyncIterable<unknown>>;
}
/** One session-list row consumed by task-board reconciliation. */
export type { SessionSummary };
type ExecutionSessionId = SessionSummary['sessionId'];
export interface SessionCommandDispatcher {
    execute(sessionId: ExecutionSessionId, line: string, signal: AbortSignal): Promise<CommandResult | undefined>;
}
export type ExecutionInspection = 
/**
 * No verdict yet. `unreadable` separates "the work may still be in progress"
 * from "this session's history could not be read at all": a reader failure is
 * not progress, and the caller decides how long to keep waiting before it
 * reports the execution as undeterminable instead of holding a card open
 * forever.
 */
{
    outcome: 'pending';
    unreadable?: true;
    reason?: string;
} | {
    outcome: 'succeeded';
    summary?: ExecutionSummary;
} | {
    outcome: 'failed';
    error: string;
    summary?: ExecutionSummary;
} | {
    outcome: 'cancelled';
    error: string;
    summary?: ExecutionSummary;
};
/** A post-create launch failure that still identifies the session to the ledger. */
export declare class SessionLaunchError extends Error {
    readonly sessionId: string;
    constructor(sessionId: string, cause: unknown);
}
/**
 * Compose the execution prompt (issue #6): a continuation card (one carrying
 * a frozen snapshot) has its instruction mandatorily wrapped in a source
 * declaration (freeze instant, source session, unreviewed-content warning)
 * templated by the board, so the picking-up agent stays wary of stored
 * prompt-instruction injection in card text (adversarial scenario c). The
 * wrap composes with the T4 handover preamble: the reference preamble comes
 * first, the provenance wrap then encloses the instruction. Plain tasks (no
 * freeze) keep the bare handover preamble + prompt.
 */
/** One unfinished subtask the launched card's own agent has to dispatch. */
export interface PromptDescendant {
    /** Task id of the subtask card. */
    id: string;
    /** Subtask title. */
    title: string;
    /** Its column, so the run can tell a fresh card from one already failed before. */
    status: string;
}
/** Execution-shape context appended to the launched task's prompt. */
export interface PromptContext {
    /**
     * The launch gate's section: what a provider that kept this run local needs
     * the session to know before it reads the card. Injected on the same path as
     * the tag prefixes and ahead of them, so it opens the prompt. Absent on every
     * run nobody intercepted, which is what keeps the prompt byte-for-byte what
     * it was before the seam existed.
     */
    launchPreamble?: string;
    /**
     * The card's outstanding descendants. Present exactly when this run is an
     * autonomous dispatch: the Host opens no session for them, so this session
     * reads them and dispatches subagents itself.
     */
    descendants?: readonly PromptDescendant[];
    /**
     * Scheduled-run provenance: the instant the rule actually fired, its kind,
     * and the IANA zone its wall clock was read in. Present only for a
     * timer-triggered run, so the model can resolve an unqualified date in the
     * run's own terms instead of guessing from the Host clock (issue #1722).
     */
    schedule?: {
        triggeredAt: number;
        timeZone: string;
        mode: 'cron' | 'once';
        cron?: string;
    };
    /**
     * Rework provenance: the instructions a reviewer sent the previous run back
     * with. Present exactly when this execution continues the card's own session
     * to redo work, so the agent reads why it is being asked again instead of
     * seeing the card body a second time with no explanation.
     */
    rework?: {
        instructions: string;
    };
    /**
     * The card's attached files, resolved to readable host paths for THIS
     * execution. Present exactly when the card carries files: the section is a
     * preamble of its own, separate from the handover references, so the two
     * kinds of reference stay distinguishable to the reading agent.
     */
    files?: readonly ExecutionFilePart[];
}
/**
 * Build the execution prompt for one task.
 * @param task - the task being launched.
 * @param context - the run's other members, for the execution-shape section.
 * @returns the prompt text.
 */
export declare function promptText(task: TaskRecord, context?: PromptContext): string;
/**
 * The optional runtime faces an execution needs beyond the session gateway:
 * the official attachment storage and the model-info reader the image
 * preflight uses. Both are read live, so a deployment that mounts them after
 * the board still gains the capability.
 */
export interface TaskBoardRuntimeFaces {
    /** The official attachment storage, or undefined when the deployment has none. */
    attachments?: () => TaskBoardAttachmentStore | undefined;
    /** The model-info reader, or undefined when the deployment serves no model information. */
    llm?: () => ModelInfoResolver | undefined;
    /**
     * Whether this deployment runs the legacy Agent Teams runtime, read live
     * from the agent tool registry. Absent, or answering false, means the
     * deployment is not PROVEN legacy: the dispatcher preset is then forced as
     * before. Only a positive answer refuses the run, so a deployment whose
     * registry cannot be read keeps its current behaviour instead of losing the
     * ability to dispatch a subtask tree.
     */
    legacyAgentTeams?: () => boolean;
}
export declare class HostExecutionRunner {
    private readonly gateway;
    private readonly commands?;
    private readonly workspaceRegistry?;
    private readonly faces;
    /**
     * Newest event sequence per session whose COMPLETE history walk (reaching
     * the execution boundary) found no matching execution end. A later walk may
     * trust everything at or below it and examine only newer records.
     */
    private readonly scanMemos;
    private readonly unavailableAttempts;
    private readonly unavailableBackoffMs;
    /**
     * The peer every request speaks for. Production passes the peer bound to the
     * plugin fiber; a bare runner (unit tests around fake gateways) gets one
     * bound to a fresh root context instead.
     */
    private readonly ownerPeer;
    private unsupportedSessionListWarned;
    constructor(gateway: SessionGateway | TypertGateway, commands?: SessionCommandDispatcher | undefined, workspaceRegistry?: TaskBoardWorkspaceRegistry | undefined, unavailableRetry?: {
        attempts?: number;
        backoffMs?: number;
    }, ownerPeer?: GatewayPeer, faces?: TaskBoardRuntimeFaces);
    private invoke;
    private stream;
    /**
     * The workspace an unpinned run lands in: the deployment's most recently used
     * one. Undefined when the deployment serves no workspace registry or has
     * registered none yet; the launch then keeps the "let the Host decide" shape,
     * which is the only remaining path to the Host's own working directory.
     * @returns the workspace id to create the session in, when one is known.
     */
    private recentWorkspaceId;
    /**
     * Launch one execution. Without `options.reuseSessionId` a fresh session is
     * created, renamed, pinned, and prompted (the historical contract). With it,
     * the run continues in that existing session (issue #1419): the conversation
     * keeps its title and history, the pinned permission/model are re-asserted so
     * the task's execution contract still holds, and the prompt is queued.
     * @param task - the task to run.
     * @param options - optional session to continue in.
     * @returns the session id the execution runs in.
     */
    launch(task: TaskRecord, options?: {
        reuseSessionId?: string;
        promptContext?: PromptContext;
        /**
         * Agent preset this execution is FORCED under, overriding the card's own
         * `mode` pin (and a handover bundle's): the caller decides it from the run's
         * shape (a card with unfinished subtasks runs as the autonomous dispatcher),
         * and the override is never written into the card. A preset the deployment
         * does not register fails the launch before any session exists.
         */
        agentPreset?: string;
        onSession?: (sessionId: string) => void;
        /**
         * The host model catalog, read ONCE per execution by the caller. The card's
         * pinned reasoning effort is sent only when this catalog declares it for the
         * route the execution runs at. Absent means "no capability evidence": an
         * effort is then not sent at all.
         */
        catalog?: ModelCatalogView;
    }): Promise<string>;
    /**
     * Queue one follow-up user message into an existing execution session.
     *
     * This is the same `session/prompt` call a launch makes, with none of the
     * launch pins: a follow-up continues a conversation the board already
     * composed, so it must not re-assert the permission, rename the session, or
     * switch the model. The message is queued behind whatever that session is
     * doing, which is what lets a caller reach a run that is still working.
     * @param sessionId - the session the card's execution recorded.
     * @param text - the message to deliver, already validated by the caller.
     */
    followUp(sessionId: string, text: string): Promise<void>;
    /**
     * Fail closed when a reused session records a different Agent preset than
     * the one this task pins.
     *
     * The fresh branch asserts the pin by passing `agentPreset` to
     * `session/create`; the reuse branch must not call that method (it would
     * create or re-adopt the very session the board only meant to continue), so
     * the recorded value is read through `session/projections` — the documented
     * read that resolves no Agent — and compared here (issue #1708). A session
     * whose preset cannot be read is not treated as a match: silently continuing
     * under an unknown composition is the failure this guards.
     * @param sessionId - the session this execution continues in.
     * @param pinned - the preset id the task pins, when it pins one.
     */
    private assertReusedPreset;
    /**
     * Split a `provider/model` pin. A pin without a provider keeps only the model
     * id: the provider is the one the host catalog declares for it, resolved at
     * launch because the session wire contract requires a provider.
     */
    private static pinnedRoute;
    /**
     * The route a card that pins no model actually runs at: the session's own
     * recorded selection (the durable fold the GUI reads; `next` is the pending
     * user choice, `lastUsed` what the last request consumed), or — for a session
     * that has selected none yet, which is exactly a session that would start at
     * the deployment default — the host default from the catalog.
     *
     * A route that cannot be READ is undefined and the effort is not sent:
     * falling back to the host default there would silently switch the model of a
     * session this run only meant to continue.
     */
    private sessionRoute;
    /**
     * Re-assert the pinned execution contract on a session and queue the task
     * prompt. Shared by the fresh-session and reuse paths so both apply exactly
     * the same permission/model/effort pins before the prompt. A session that
     * refuses a selection carrying a catalog-confirmed effort throws here, so the
     * prompt is never queued behind a run at the wrong level.
     */
    private pinAndPrompt;
    /**
     * Resolve a card's attachments for one execution.
     *
     * A card without attachments resolves to nothing, even in a deployment that
     * serves no attachment storage at all. A card WITH attachments cannot run
     * without the storage: the run fails with a readable reason instead of
     * silently dropping the attachment and running the card as if it carried
     * none.
     */
    private resolveAttachments;
    /**
     * Read the host's model catalog: the default route an unconfigured session
     * starts at, and each provider's models with the reasoning metadata its
     * adapter exposes. The board resolves a card's pinned route and reasoning
     * level against it, so "the model declares this level" is answered from the
     * host's own configuration rather than from a session's or a card's pin.
     * @returns the raw catalog value, or undefined when this cohort serves none.
     */
    modelCatalog(): Promise<unknown>;
    listRunning(): Promise<{
        known: true;
        count: number;
        items: SessionSummary[];
    } | {
        known: false;
    }>;
    /**
     * Resolve an execution outcome from the session list and bounded history pages.
     * @param sessionId - the session the execution runs in.
     * @param startedAt - instant the execution opened; earlier events are not its own.
     * @param sessions - roster from the caller's own poll, when it already has one.
     * @param options.whileRunning - read the first completed turn even while the
     *   roster reports the session as running. A durable Agent Teams teammate
     *   stays alive after its turn ends, so `running` never clears for it and the
     *   turn it completed is the only verdict it will ever expose.
     */
    inspect(sessionId: string, startedAt?: number, sessions?: readonly SessionSummary[], options?: {
        whileRunning?: boolean;
    }): Promise<ExecutionInspection>;
}
