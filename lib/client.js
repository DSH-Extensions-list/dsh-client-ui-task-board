window.__ModuleLoader__.load({
	id: "@linxin666/dsh-client-ui-task-board",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		let _deepseek_ai_dsh_client_store = require("@deepseek-ai/dsh-client-store");
		//#region src/core/extension.ts
		/** Cordis service name the host and browser halves each publish. */
		const TASK_BOARD_SERVICE_NAME = "taskBoard";
		/** Child seat a provider registers its task-detail section into. */
		const TASK_BOARD_DETAIL_SECTION = "task-board.detail.section";
		/** Child seat a provider registers its settings section into. */
		const TASK_BOARD_SETTINGS_SECTION = "task-board.settings.section";
		/** Child seat a provider registers its card decoration into. */
		const TASK_BOARD_CARD_DECORATION = "task-board.card.decoration";
		/**
		* Child seat a provider registers its new-card section into: its own
		* create-time configuration, rendered inside the create dialog's execution
		* settings, whose draft the board stores on the card it creates.
		*/
		const TASK_BOARD_COMPOSE_SECTION = "task-board.compose.section";
		/**
		* Largest accepted extension payload, in bytes of its JSON serialization. One
		* integration entry — and one action payload — may carry schema the board does
		* not interpret, but never enough of it to bloat the ledger or the action
		* channel.
		*/
		const TASK_BOARD_PAYLOAD_LIMIT_BYTES = 64 * 1024;
		/** Depth beyond which a payload is refused instead of walked. */
		const PAYLOAD_DEPTH_LIMIT = 64;
		/** Whether a value is a plain JSON value (no undefined, function, symbol, bigint or cycle). */
		function isJsonValue(value, depth) {
			if (depth > PAYLOAD_DEPTH_LIMIT) return false;
			if (value === null) return true;
			switch (typeof value) {
				case "string":
				case "boolean": return true;
				case "number": return Number.isFinite(value);
				case "undefined": return true;
				case "object": break;
				default: return false;
			}
			if (Array.isArray(value)) return value.every((item) => isJsonValue(item, depth + 1));
			const prototype = Object.getPrototypeOf(value);
			if (prototype !== Object.prototype && prototype !== null) return false;
			return Object.values(value).every((item) => isJsonValue(item, depth + 1));
		}
		/**
		* Validate one extension payload: a pure JSON object whose serialization fits
		* {@link TASK_BOARD_PAYLOAD_LIMIT_BYTES}. Arrays, primitives and non-plain
		* objects are refused; the board never interprets the keys.
		* @param value - candidate payload.
		* @returns whether the value is an acceptable opaque payload.
		*/
		function isTaskBoardExtensionPayload(value) {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
			if (!isJsonValue(value, 0)) return false;
			try {
				return new TextEncoder().encode(JSON.stringify(value)).length <= TASK_BOARD_PAYLOAD_LIMIT_BYTES;
			} catch {
				return false;
			}
		}
		/**
		* Normalize a task's whole integrations container: a plain JSON object whose
		* values are each an opaque provider payload within the size limit. A malformed
		* container normalizes to undefined (the field is dropped), and one malformed
		* entry is dropped alone so a single bad provider can never take a card — or
		* another provider's data — with it.
		* @param value - candidate container from the wire, the ledger, or a create input.
		* @returns the cleaned container, or undefined when nothing usable remains.
		*/
		function normalizeTaskIntegrations(value) {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return void 0;
			const prototype = Object.getPrototypeOf(value);
			if (prototype !== Object.prototype && prototype !== null) return void 0;
			const result = {};
			for (const [key, entry] of Object.entries(value)) {
				if (key === "") continue;
				if (!isTaskBoardExtensionPayload(entry)) continue;
				result[key] = entry;
			}
			return Object.keys(result).length === 0 ? void 0 : result;
		}
		/** Maximum byte length of one attachment (10 MiB). */
		const TASK_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
		/** Maximum byte length of all attachments of one card together (32 MiB). */
		const TASK_ATTACHMENT_TOTAL_MAX_BYTES = 32 * 1024 * 1024;
		/** Raster media types the official image path accepts. */
		const TASK_ATTACHMENT_IMAGE_MEDIA_TYPES = [
			"image/png",
			"image/jpeg",
			"image/webp",
			"image/gif"
		];
		/** Longest accepted display name of an attachment. */
		const ATTACHMENT_NAME_MAX_LENGTH = 255;
		/** Longest accepted media type of an attachment. */
		const ATTACHMENT_MEDIA_TYPE_MAX_LENGTH = 255;
		/** Longest accepted storage identifier of an attachment. */
		const ATTACHMENT_ID_MAX_LENGTH = 512;
		const SHA256_PATTERN = /^[0-9a-f]{64}$/;
		const MEDIA_TYPE_PATTERN = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;
		/** Every key one attachment may carry. */
		const ATTACHMENT_KEYS = [
			"kind",
			"attachmentId",
			"name",
			"bytes",
			"mediaType",
			"sha256",
			"width",
			"height"
		];
		function isPlainObject(value) {
			return typeof value === "object" && value !== null && !Array.isArray(value);
		}
		/** Whether a value is a well-formed positive pixel count. */
		function isPixelCount(value) {
			return typeof value === "number" && Number.isInteger(value) && value > 0;
		}
		/**
		* The canonical display name of an attachment.
		*
		* A name reaches the ledger from two directions: the browser picks it, and an
		* execution prompt reads it. Both make one form mandatory — the name must be
		* a single line without any path part, so it can neither break out of the
		* prompt line nor point at a directory.
		*
		* The canonical form is therefore: the LEAF of whatever path-like text was
		* offered, every control character (a newline included) turned into a space,
		* whitespace runs collapsed into one space, the result trimmed and bounded.
		* An empty result becomes a fixed placeholder.
		*
		* The Host upload path canonicalizes the name BEFORE publishing it, and the
		* wire gate accepts only a name that already IS canonical — so the name the
		* ledger holds and the name the storage holds are the same string.
		* @param value - the offered name.
		* @returns the canonical name.
		*/
		function canonicalAttachmentName(value) {
			const cleaned = ((typeof value === "string" ? value : "").split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
			if (cleaned === "") return "attachment";
			return cleaned.slice(0, ATTACHMENT_NAME_MAX_LENGTH);
		}
		/**
		* Whether an unknown value is a well-formed attachment (the STRICT gate: the
		* wire path uses it, so a hand-written payload cannot smuggle an extra field
		* onto the ledger, a path-like name, or an image without its pixel size).
		* @param value - the candidate attachment.
		* @returns whether the value is a usable attachment.
		*/
		function isTaskAttachment(value) {
			if (!isPlainObject(value)) return false;
			if (Object.keys(value).some((key) => !ATTACHMENT_KEYS.includes(key))) return false;
			if (value.kind !== "image" && value.kind !== "file") return false;
			if (typeof value.attachmentId !== "string") return false;
			const id = value.attachmentId;
			if (id === "" || id.length > ATTACHMENT_ID_MAX_LENGTH) return false;
			if (id.includes("/") || id.includes("\\") || id.includes("..")) return false;
			if (typeof value.name !== "string") return false;
			if (value.name !== canonicalAttachmentName(value.name)) return false;
			if (typeof value.bytes !== "number" || !Number.isInteger(value.bytes) || value.bytes < 0) return false;
			if (typeof value.mediaType !== "string" || value.mediaType.length > ATTACHMENT_MEDIA_TYPE_MAX_LENGTH) return false;
			if (!MEDIA_TYPE_PATTERN.test(value.mediaType)) return false;
			if (value.mediaType !== value.mediaType.toLowerCase()) return false;
			if (typeof value.sha256 !== "string" || !SHA256_PATTERN.test(value.sha256)) return false;
			if (value.kind === "image") {
				if (!TASK_ATTACHMENT_IMAGE_MEDIA_TYPES.includes(value.mediaType.toLowerCase())) return false;
				if (!isPixelCount(value.width) || !isPixelCount(value.height)) return false;
			} else if (value.width !== void 0 || value.height !== void 0) return false;
			return true;
		}
		/**
		* Repair one persisted attachment entry: canonicalize its name and keep the
		* fields that are usable. An entry that cannot be repaired — an unknown kind,
		* a malformed identifier, an image without its pixel size — is dropped.
		* @param value - the persisted entry.
		* @returns the repaired attachment, or undefined when it cannot be repaired.
		*/
		function repairAttachment(value) {
			if (!isPlainObject(value)) return void 0;
			if (value.kind !== "image" && value.kind !== "file") return void 0;
			if (typeof value.attachmentId !== "string") return void 0;
			const id = value.attachmentId;
			if (id === "" || id.length > ATTACHMENT_ID_MAX_LENGTH) return void 0;
			if (id.includes("/") || id.includes("\\") || id.includes("..")) return void 0;
			if (typeof value.bytes !== "number" || !Number.isInteger(value.bytes) || value.bytes < 0) return void 0;
			if (typeof value.mediaType !== "string" || !MEDIA_TYPE_PATTERN.test(value.mediaType)) return void 0;
			if (typeof value.sha256 !== "string" || !SHA256_PATTERN.test(value.sha256)) return void 0;
			const name = canonicalAttachmentName(value.name);
			if (value.kind === "image") {
				if (!TASK_ATTACHMENT_IMAGE_MEDIA_TYPES.includes(value.mediaType.toLowerCase())) return void 0;
				if (!isPixelCount(value.width) || !isPixelCount(value.height)) return void 0;
				return {
					kind: "image",
					attachmentId: id,
					name,
					bytes: value.bytes,
					mediaType: value.mediaType.toLowerCase(),
					sha256: value.sha256,
					width: value.width,
					height: value.height
				};
			}
			if (value.width !== void 0 || value.height !== void 0) return void 0;
			return {
				kind: "file",
				attachmentId: id,
				name,
				bytes: value.bytes,
				mediaType: value.mediaType.toLowerCase(),
				sha256: value.sha256
			};
		}
		/**
		* Drop the repeated storage identifiers of a list, keeping the FIRST entry of
		* each identifier.
		*
		* The storage is content-addressed, so the same bytes uploaded twice produce
		* the same identifier. A list that carried the identifier twice would render
		* two rows for one object and claim it twice against the card's limits, so the
		* list is deduplicated at the boundary that can produce it.
		* @param attachments - the candidate list.
		* @returns the deduplicated list, in the original order.
		*/
		function dedupeAttachments(attachments) {
			const seen = /* @__PURE__ */ new Set();
			const unique = [];
			for (const attachment of attachments) {
				if (seen.has(attachment.attachmentId)) continue;
				seen.add(attachment.attachmentId);
				unique.push(attachment);
			}
			return unique;
		}
		/**
		* Repair a persisted attachment list: canonicalize the names, drop the
		* entries that cannot be repaired, deduplicate the storage identifiers, and
		* cap the count and the byte totals. Returns undefined when nothing usable
		* remains, so the caller clears the field instead of storing an empty list —
		* the same policy the tag and schedule repairs follow.
		* @param value - the persisted value.
		* @returns the repaired list, or undefined when nothing survives.
		*/
		function normalizeAttachments(value) {
			if (!Array.isArray(value)) return void 0;
			const repaired = [];
			const seen = /* @__PURE__ */ new Set();
			let total = 0;
			for (const entry of value) {
				const attachment = repairAttachment(entry);
				if (attachment === void 0) continue;
				if (attachment.bytes > 10485760) continue;
				if (total + attachment.bytes > 33554432) continue;
				if (seen.has(attachment.attachmentId)) continue;
				seen.add(attachment.attachmentId);
				total += attachment.bytes;
				repaired.push(attachment);
				if (repaired.length >= 8) break;
			}
			return repaired.length === 0 ? void 0 : repaired;
		}
		//#endregion
		//#region src/core/tasks.ts
		/**
		* Upper bound of one recorded summary, in characters. The ledger stores a
		* conclusion, not a transcript: a reader that needs the whole message follows
		* {@link ExecutionSummary.seq} into the session history.
		*/
		const EXECUTION_SUMMARY_LIMIT = 4e3;
		/**
		* Repair a persisted rework block: only a non-blank instruction string
		* survives, so a hand-edited ledger loses the block instead of the execution.
		*/
		function normalizeExecutionRework(value) {
			if (typeof value !== "object" || value === null) return void 0;
			const instructions = value.instructions;
			if (typeof instructions !== "string") return void 0;
			const trimmed = instructions.trim();
			return trimmed === "" ? void 0 : { instructions: trimmed };
		}
		/** Every stop reason this build understands; the repair and wire gates share it. */
		const SCHEDULE_STOP_REASONS = [
			"fired",
			"limit",
			"no-target",
			"missed",
			"busy",
			"permission",
			"launch-failed"
		];
		/**
		* The rule's total run budget: one for a one-shot, the stored cap for a
		* recurring rule, and undefined when the rule is unlimited.
		* @param rule - the schedule rule.
		* @returns the budget, or undefined for an uncapped rule.
		*/
		function scheduleRunBudget(rule) {
			if (rule.mode === "once") return 1;
			return rule.maxRuns;
		}
		/**
		* Repair a persisted tag list: keep the well-formed entries, trim, drop
		* blanks and repeats, cap the count, and collapse a blank prompt line to
		* "display-only". Returns undefined when nothing usable remains, so the caller
		* clears the field instead of storing an empty array.
		*/
		function normalizeTags(value) {
			if (!Array.isArray(value)) return void 0;
			const tags = [];
			const seen = /* @__PURE__ */ new Set();
			for (const entry of value) {
				if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
				const row = entry;
				if (typeof row.name !== "string") continue;
				const name = row.name.trim();
				if (name === "" || name.length > 32 || seen.has(name)) continue;
				const raw = typeof row.promptPrefix === "string" ? row.promptPrefix.trim() : "";
				const promptPrefix = raw === "" ? void 0 : raw.slice(0, 200);
				seen.add(name);
				tags.push(promptPrefix === void 0 ? { name } : {
					name,
					promptPrefix
				});
				if (tags.length >= 8) break;
			}
			return tags.length === 0 ? void 0 : tags;
		}
		/**
		* Stable palette slot (0..5) for a tag name. The same label always lands on the
		* same tone, so a badge needs no stored colour and two tasks sharing a label
		* cannot disagree about it.
		*/
		function tagTone(name) {
			let hash = 0;
			for (const char of name) hash = hash * 31 + (char.codePointAt(0) ?? 0) >>> 0;
			return hash % 6;
		}
		/**
		* Union of the labels already carried by `tasks`, first occurrence wins (the
		* oldest task's hint is the one offered). Feeds the editor's name datalist and
		* the board's tag filter, so a label defined once can be reused everywhere.
		*/
		function collectKnownTags(tasks) {
			const known = [];
			const seen = /* @__PURE__ */ new Set();
			for (const task of tasks) for (const tag of task.tags ?? []) {
				if (seen.has(tag.name)) continue;
				seen.add(tag.name);
				known.push(tag);
			}
			return known;
		}
		/**
		* Statuses a task may be archived from: every status but `running`, whose
		* execution the runner still owns until it settles. A settled-only gate made
		* the duplicate-and-archive flow a silent no-op for scheduled tasks, which
		* return to `todo` after every successful run (issue #1447).
		*/
		const ARCHIVABLE_STATUSES = [
			"backlog",
			"todo",
			"done",
			"failed"
		];
		/** Permission presets a task may pin on its execution session (the `/permission <id>` ids). */
		const TASK_PERMISSIONS = [
			"read-only",
			"workspace-write",
			"danger-full-access"
		];
		/** Whether an unknown value is a known permission preset id. */
		function isTaskPermission(value) {
			return typeof value === "string" && TASK_PERMISSIONS.includes(value);
		}
		/** The five kanban columns, in display order. */
		const COLUMNS = [
			{
				status: "backlog",
				label: "Backlog"
			},
			{
				status: "todo",
				label: "To Do"
			},
			{
				status: "running",
				label: "In Progress"
			},
			{
				status: "done",
				label: "Done"
			},
			{
				status: "failed",
				label: "Failed"
			}
		];
		/**
		* Statuses a card may be moved to by hand: every column. The board UI and the
		* agent tool surface share this one list, so no column can be manual on one
		* surface and locked on the other.
		*
		* The column is a board statement, not a claim about a run. A hand-written
		* `done`/`failed` declares that the work finished (or failed) outside a
		* Host-run execution — human hands, an external system — and a hand-written
		* `running` says the work is under way without a tracked session. None of them
		* creates an {@link ExecutionRecord}, which is what keeps a declaration
		* distinguishable from a recorded outcome in the card's execution history; the
		* next settled run overwrites the column with the real one.
		*/
		const MANUAL_STATUSES = [
			"backlog",
			"todo",
			"running",
			"done",
			"failed"
		];
		/** All valid statuses (closed union guard). */
		const ALL_STATUSES = [
			"backlog",
			"todo",
			"running",
			"done",
			"failed"
		];
		/** Brand an unknown string as a status; undefined when it is not one. */
		function isTaskStatus(value) {
			return typeof value === "string" && ALL_STATUSES.includes(value);
		}
		/**
		* Whether the manual move `from` -> `to` is a legal *column* change: any
		* column, and never the one the card already shows.
		*
		* Whether the card may be moved at all is a separate question. The lock an
		* executing card carries belongs to its open execution, never to the column
		* text, so it is {@link canMoveTask} — not this predicate — that expresses it.
		*/
		function canMoveManually(from, to) {
			return from !== to && MANUAL_STATUSES.includes(to);
		}
		/**
		* Whether the board may move `task` to `to` by hand: the card is on-board,
		* holds no open execution, and the target is a legal column change. The ledger,
		* the detail view's status buttons and the board's drop handler all decide
		* through this one predicate, so no two surfaces can disagree about a card.
		*/
		function canMoveTask(task, to) {
			return task.archivedAt === void 0 && !hasOpenExecution(task) && canMoveManually(task.status, to);
		}
		/**
		* Whether the task still has an execution the runner has not settled. This —
		* not the `running` column — is what "the runner owns this card" means: a card
		* parked in `running` by hand has no session and stays fully movable.
		*/
		function hasOpenExecution(task) {
			return task.executions.some((execution) => execution.endedAt === void 0);
		}
		/** Normalize one optional execution-target string: trim; blank collapses to undefined. */
		function normalizeTargetId(value) {
			const trimmed = value?.trim();
			return trimmed === void 0 || trimmed === "" ? void 0 : trimmed;
		}
		/**
		* Build the persisted freeze snapshot from a sanitized input, stamping the
		* freeze instant (shared by the create and update use cases).
		*/
		function freezeOf(input, now) {
			return {
				goal: input.goal,
				progress: input.progress,
				next: input.next,
				frozenAt: now,
				...input.redacted === true ? { redacted: true } : {},
				...input.frozenBy === void 0 || input.frozenBy === "" ? {} : { frozenBy: input.frozenBy }
			};
		}
		/** Create a task from user input. */
		function createTask(input, now, id) {
			const tags = normalizeTags(input.tags);
			const integrations = normalizeTaskIntegrations(input.integrations);
			const attachments = normalizeAttachments(input.attachments);
			return {
				id,
				title: input.title.trim(),
				description: input.description.trim(),
				prompt: input.prompt.trim(),
				parentId: normalizeTargetId(input.parentId),
				status: input.status ?? "todo",
				createdAt: now,
				updatedAt: now,
				executions: [],
				workspaceId: normalizeTargetId(input.workspaceId),
				mode: normalizeTargetId(input.mode),
				permission: isTaskPermission(input.permission) ? input.permission : void 0,
				model: normalizeTargetId(input.model),
				reasoningEffort: normalizeTargetId(input.reasoningEffort),
				reuseSession: input.reuseSession === true ? true : void 0,
				...input.freeze === void 0 ? {} : { freeze: freezeOf(input.freeze, now) },
				...input.handover === void 0 ? {} : { handover: {
					...input.handover,
					bundledAt: now
				} },
				...tags === void 0 ? {} : { tags },
				...integrations === void 0 ? {} : { integrations },
				...attachments === void 0 ? {} : { attachments },
				...input.hidden === true ? { hidden: true } : {}
			};
		}
		/** Clone a task with an updated status and a fresh updatedAt. */
		function withStatus(task, status, now) {
			return {
				...task,
				status,
				updatedAt: now
			};
		}
		/** Every field a schedule patch may carry; the rest of the rule is carried over. */
		const SCHEDULE_PATCH_KEYS = [
			"enabled",
			"mode",
			"cron",
			"at",
			"timeZone",
			"nextRunAt",
			"lastTriggeredAt",
			"runCount",
			"maxRuns",
			"endedAt",
			"endedReason",
			"skippedAt",
			"skippedReason"
		];
		/**
		* Merge a schedule patch into a task's schedule rule (creating it when
		* absent), with a fresh updatedAt. Keys present in the patch overwrite the
		* current value — including explicit `undefined`, which clears a field (used
		* to disarm `nextRunAt` or to drop an ended/skip record); absent keys keep
		* their current value.
		*/
		function withSchedule(task, patch, now) {
			const schedule = task.schedule === void 0 ? {
				enabled: false,
				mode: "cron",
				nextRunAt: void 0,
				lastTriggeredAt: void 0,
				runCount: 0
			} : { ...task.schedule };
			const fields = schedule;
			const next = patch;
			for (const key of SCHEDULE_PATCH_KEYS) {
				if (!(key in patch)) continue;
				if (next[key] === void 0) delete fields[key];
				else fields[key] = next[key];
			}
			if (schedule.enabled !== true) schedule.enabled = false;
			if (schedule.mode !== "once") schedule.mode = "cron";
			if (!Number.isFinite(schedule.runCount) || schedule.runCount < 0) schedule.runCount = 0;
			return {
				...task,
				updatedAt: now,
				schedule
			};
		}
		/** A settled-execution summary string for the detail view. */
		function executionLabel(execution) {
			if (execution.result === "succeeded") return "succeeded";
			if (execution.result === "failed") return "failed";
			if (execution.result === "cancelled") return "cancelled";
			return "running";
		}
		/**
		* Clamp a configured depth into the supported range. Anything unusable
		* (absent, non-numeric, not finite) falls back to the default, so a bad
		* configuration narrows the tree instead of lifting the guard.
		*/
		function normalizeSubtaskDepth(value) {
			if (typeof value !== "number" || !Number.isFinite(value)) return 1;
			const depth = Math.trunc(value);
			if (depth < 1) return 1;
			if (depth > 3) return 3;
			return depth;
		}
		/** Whether an unknown value is a settled execution outcome. */
		function isExecutionOutcome(value) {
			return value === "succeeded" || value === "failed" || value === "cancelled";
		}
		/** Build the reusable index for a task list (ledger order preserved). */
		function buildLineageIndex(tasks) {
			const byId = /* @__PURE__ */ new Map();
			const childrenByParent = /* @__PURE__ */ new Map();
			for (const task of tasks) {
				byId.set(task.id, task);
				if (task.parentId === void 0) continue;
				const siblings = childrenByParent.get(task.parentId);
				if (siblings === void 0) childrenByParent.set(task.parentId, [task]);
				else siblings.push(task);
			}
			return {
				byId,
				childrenByParent
			};
		}
		function indexOf(tasks) {
			return new Map(tasks.map((task) => [task.id, task]));
		}
		/**
		* Nearest-first ancestor chain of a task. The walk is cycle-safe and bounded
		* by the ledger size rather than by the deployment maximum: a chain stored
		* under a larger limit survives that limit being lowered, and restore and
		* inheritance must still see all of it.
		*/
		function ancestorChain(tasks, task, lineage) {
			const index = lineage?.byId ?? indexOf(tasks);
			const chain = [];
			const seen = /* @__PURE__ */ new Set([task.id]);
			let current = task.parentId === void 0 ? void 0 : index.get(task.parentId);
			while (current !== void 0 && chain.length < tasks.length) {
				if (seen.has(current.id)) break;
				seen.add(current.id);
				chain.push(current);
				current = current.parentId === void 0 ? void 0 : index.get(current.parentId);
			}
			return chain;
		}
		/** Root-to-task depth: a root task is 0, its subtask 1, and so on. */
		function taskDepth(tasks, id, lineage) {
			const task = (lineage?.byId ?? indexOf(tasks)).get(id);
			return task === void 0 ? 0 : ancestorChain(tasks, task, lineage).length;
		}
		/** Direct subtasks of a task, in ledger order. */
		function directSubtasks(tasks, id, lineage) {
			if (lineage !== void 0) return [...lineage.childrenByParent.get(id) ?? []];
			return tasks.filter((task) => task.parentId === id);
		}
		/**
		* Descendants of a task in breadth-first order, bounded by maxSubtaskDepth
		* total depth. The visited set keeps a malformed ledger from looping.
		*/
		function descendantTasks(tasks, id, maxSubtaskDepth, lineage) {
			const visited = /* @__PURE__ */ new Set([id]);
			const found = [];
			let frontier = [id];
			for (let depth = 1; depth <= maxSubtaskDepth && frontier.length > 0; depth += 1) {
				const next = [];
				for (const parentId of frontier) {
					const children = lineage === void 0 ? tasks.filter((task) => task.parentId === parentId) : lineage.childrenByParent.get(parentId) ?? [];
					for (const task of children) {
						if (visited.has(task.id)) continue;
						visited.add(task.id);
						found.push(task);
						next.push(task.id);
					}
				}
				frontier = next;
			}
			return found;
		}
		/**
		* Height of a task's own subtree (0 for a leaf), bounded by the hard maximum.
		* The visited set makes the walk terminate on a cyclic hand-edited ledger
		* instead of recursing until the stack overflows.
		*/
		function subtreeHeight(tasks, id, visited = /* @__PURE__ */ new Set(), lineage) {
			if (visited.has(id)) return 0;
			const seen = /* @__PURE__ */ new Set([...visited, id]);
			const children = directSubtasks(tasks, id, lineage);
			if (children.length === 0) return 0;
			let height = 0;
			for (const child of children) height = Math.max(height, 1 + subtreeHeight(tasks, child.id, seen, lineage));
			return Math.min(height, 3);
		}
		/**
		* Whether childId may be attached under parentId. A null parent detaches and
		* is always allowed for a known task. Otherwise the link must name an
		* on-board task that is neither the child itself nor one of its descendants,
		* and the resulting depth (parent depth + 1 + the child own subtree height)
		* must stay within maxSubtaskDepth.
		*/
		function checkParentLink(tasks, childId, parentId, maxSubtaskDepth, lineage) {
			if ((lineage === void 0 ? tasks.find((task) => task.id === childId) : lineage.byId.get(childId)) === void 0) return {
				ok: false,
				reason: "unknown-task"
			};
			if (parentId === null || parentId === "") return { ok: true };
			if (parentId === childId) return {
				ok: false,
				reason: "self-parent"
			};
			const parent = lineage === void 0 ? tasks.find((task) => task.id === parentId) : lineage.byId.get(parentId);
			if (parent === void 0) return {
				ok: false,
				reason: "unknown-parent"
			};
			if (parent.archivedAt !== void 0) return {
				ok: false,
				reason: "archived-parent"
			};
			if (descendantTasks(tasks, childId, 3, lineage).some((task) => task.id === parentId)) return {
				ok: false,
				reason: "cycle"
			};
			if (taskDepth(tasks, parentId, lineage) + 1 + subtreeHeight(tasks, childId, /* @__PURE__ */ new Set(), lineage) > maxSubtaskDepth) return {
				ok: false,
				reason: "depth-exceeded"
			};
			return { ok: true };
		}
		/**
		* Whether a card still has work outstanding: anything outside the `done`
		* column. It keys on the column alone, so it covers both a subtask that ran
		* and one an operator moved to done by hand.
		*/
		function isOutstanding(task) {
			return task.status !== "done";
		}
		/**
		* The failure text the Host records when a run would have been forced under
		* the dispatcher preset on a deployment that cannot orchestrate.
		*
		* A finished sentence rather than a code (the shape `core/workspace-target.ts`
		* gives its missing-workspace refusal): the ledger stores it as the
		* execution's failure text, the agent tools serve it to a model, and any
		* client prints it verbatim. It names the fix, not the mechanism. The launch
		* is refused before any session exists, because the dispatcher preset would
		* otherwise stop and wait for a human reply that an unattended run never
		* brings.
		*/
		const LEGACY_AGENT_TEAMS_REASON = "this deployment runs the legacy Agent Teams runtime, which cannot dispatch a card that has unfinished subtasks under the liangshen preset; disable that runtime and restart the Host, or finish the subtasks before running";
		/**
		* Whether a recorded failure text is the legacy-runtime refusal, which the
		* browser half renders in the reader's own language.
		* @param reason - the execution's recorded failure text.
		* @returns true when that run was refused for a deployment that cannot orchestrate.
		*/
		function isLegacyAgentTeamsReason(reason) {
			return reason === LEGACY_AGENT_TEAMS_REASON;
		}
		/**
		* Whether a card belongs to a run's dispatch set: the card the request named,
		* or a card whose work is still outstanding. Kept for the browser's subtask
		* preview; the Host run itself opens the clicked card alone
		* ({@link cascadeTargets}).
		* @param task - the candidate card.
		* @param rootId - the task the run request named.
		* @returns false when this card is finished and left alone.
		*/
		function joinsCascadeRun(task, rootId) {
			return task.id === rootId || isOutstanding(task);
		}
		/**
		* The permission a task would actually run under: its handover bundle's pin
		* wins over the plain pin field, exactly as the runner resolves it.
		*/
		function effectiveTaskPermission(task) {
			return task.handover?.permission ?? task.permission;
		}
		//#endregion
		//#region src/core/use-cases/task-archive.ts
		/**
		* Archive/restore task use case: move a task off the main board and back,
		* whatever its status but running. The task keeps its status, execution
		* history, and transcript references, while archiving disarms any schedule so
		* it cannot create more execution records until the user restores and
		* re-enables it.
		*
		* Subtask trees move as a unit: archiving takes the whole subtree (an on-board
		* subtask under an archived parent would be unreachable from its parent) and
		* refuses the whole group while any member is running. Restoring brings the
		* task, its ancestors and its subtree back together.
		*/
		/** The archive/restore id set: the task, its subtree, and (for restore) its ancestors. */
		function groupIds(tasks, id, maxSubtaskDepth, withAncestors) {
			const target = tasks.find((task) => task.id === id);
			const ids = /* @__PURE__ */ new Set([id]);
			for (const task of descendantTasks(tasks, id, normalizeSubtaskDepth(maxSubtaskDepth))) ids.add(task.id);
			if (withAncestors && target !== void 0) for (const ancestor of ancestorChain(tasks, target)) ids.add(ancestor.id);
			return ids;
		}
		/**
		* Archive one task and its subtasks: only a running member keeps the group on
		* the board (its runner still owns its lifecycle until the execution settles);
		* any other status can be archived. Archiving disarms schedules; an
		* already-archived task is a no-op.
		*/
		function applyArchiveTask(tasks, id, now, maxSubtaskDepth = 1) {
			const target = tasks.find((task) => task.id === id);
			if (target === void 0 || target.archivedAt !== void 0) return {
				tasks,
				archived: false
			};
			const ids = groupIds(tasks, id, maxSubtaskDepth, false);
			if (tasks.some((task) => ids.has(task.id) && !ARCHIVABLE_STATUSES.includes(task.status))) return {
				tasks,
				archived: false
			};
			let applied = false;
			return {
				tasks: tasks.map((task) => {
					if (!ids.has(task.id) || task.archivedAt !== void 0) return task;
					applied = true;
					const schedule = task.schedule === void 0 ? void 0 : {
						...task.schedule,
						enabled: false,
						nextRunAt: void 0
					};
					return {
						...task,
						...schedule === void 0 ? {} : { schedule },
						archivedAt: now,
						updatedAt: now
					};
				}),
				archived: applied
			};
		}
		/**
		* Restore one task back onto the main board, together with its ancestors (an
		* on-board subtask must not point at an archived parent) and its subtasks.
		*/
		function applyRestoreTask(tasks, id, now, maxSubtaskDepth = 1) {
			const target = tasks.find((task) => task.id === id);
			if (target === void 0 || target.archivedAt === void 0) return {
				tasks,
				archived: false
			};
			const ids = groupIds(tasks, id, maxSubtaskDepth, true);
			let applied = false;
			return {
				tasks: tasks.map((task) => {
					if (!ids.has(task.id) || task.archivedAt === void 0) return task;
					applied = true;
					const { archivedAt: _archived, ...rest } = task;
					return {
						...rest,
						updatedAt: now
					};
				}),
				archived: applied
			};
		}
		//#endregion
		//#region src/core/schedule.ts
		/** Inclusive ranges per field, in cron order. */
		const FIELD_RANGES = [
			[0, 59],
			[0, 23],
			[1, 31],
			[1, 12],
			[0, 7]
		];
		/** IANA `Area/Location`, plus the bare `UTC` the platform reports. */
		const IANA_ZONE = /^[A-Za-z][A-Za-z0-9_+.-]*(?:\/[A-Za-z0-9_+.-]+)+$/;
		/** Cached formatters: constructing an Intl formatter dominates the cost of a resolve. */
		const FORMATTERS = /* @__PURE__ */ new Map();
		function zoneFormatter(timeZone) {
			let formatter = FORMATTERS.get(timeZone);
			if (formatter === void 0) {
				formatter = new Intl.DateTimeFormat("en-US", {
					timeZone,
					hourCycle: "h23",
					year: "numeric",
					month: "2-digit",
					day: "2-digit",
					hour: "2-digit",
					minute: "2-digit"
				});
				FORMATTERS.set(timeZone, formatter);
			}
			return formatter;
		}
		/**
		* The wall-clock reading of one instant in an explicit zone. Reading through
		* Intl (rather than the process `Date` accessors) is what makes the result
		* independent of the Host's own TZ.
		* @param timeZone - explicit IANA zone.
		* @param epochMs - instant to read.
		* @returns the zone-local calendar and clock fields.
		*/
		function partsInZone(timeZone, epochMs) {
			const fields = {};
			for (const part of zoneFormatter(timeZone).formatToParts(new Date(epochMs))) if (part.type !== "literal") fields[part.type] = part.value;
			return {
				year: Number(fields.year),
				month: Number(fields.month),
				day: Number(fields.day),
				hour: Number(fields.hour),
				minute: Number(fields.minute)
			};
		}
		/** The zone's UTC offset in effect at one instant, in milliseconds. */
		function offsetAt(timeZone, epochMs) {
			const parts = partsInZone(timeZone, epochMs);
			return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - epochMs;
		}
		/**
		* Resolve a wall clock in an explicit zone to its instant.
		*
		* The offset is probed a day either side of the naive guess so both DST
		* transitions are covered, then every candidate offset whose inverse maps back
		* to the requested wall clock is kept. No survivor means the wall clock does
		* not exist (a spring-forward gap); several means it is ambiguous (a fall-back
		* overlap), and the earliest instant wins so the repeated clock is taken once.
		* @param timeZone - explicit IANA zone.
		* @param year - full calendar year.
		* @param month - 1-12.
		* @param day - day of month.
		* @param hour - 0-23.
		* @param minute - 0-59.
		* @returns the instant in ms epoch, or undefined when the wall clock is skipped.
		*/
		function zonedEpoch(timeZone, year, month, day, hour, minute) {
			const naive = Date.UTC(year, month - 1, day, hour, minute);
			const offsets = /* @__PURE__ */ new Set([
				offsetAt(timeZone, naive - 864e5),
				offsetAt(timeZone, naive),
				offsetAt(timeZone, naive + 864e5)
			]);
			let earliest;
			for (const offset of offsets) {
				const candidate = naive - offset;
				const parts = partsInZone(timeZone, candidate);
				if (parts.year !== year || parts.month !== month || parts.day !== day) continue;
				if (parts.hour !== hour || parts.minute !== minute) continue;
				if (earliest === void 0 || candidate < earliest) earliest = candidate;
			}
			return earliest;
		}
		/**
		* The Host process's IANA zone, used for schedules that store no zone of their
		* own (a ledger written before zones were persisted).
		* @returns a zone name Intl accepts, never empty.
		*/
		function resolveHostTimeZone() {
			try {
				const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
				return typeof zone === "string" && zone !== "" ? zone : "UTC";
			} catch {
				return "UTC";
			}
		}
		/**
		* Whether a value names a zone this runtime can actually resolve. A stored
		* zone is trusted only after it round-trips through Intl, so a typo or a zone
		* that this ICU build does not know can never arm a schedule.
		* @param value - candidate zone name.
		* @returns true when the name is usable.
		*/
		function isValidTimeZone(value) {
			if (value.trim() !== value || value === "") return false;
			if (value !== "UTC" && !IANA_ZONE.test(value)) return false;
			try {
				return new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions().timeZone !== void 0;
			} catch {
				return false;
			}
		}
		/**
		* Parse a 5-field cron expression.
		* @returns the match sets, or null when the expression is invalid.
		*/
		function parseCron(expr) {
			const fields = expr.trim().split(/\s+/);
			if (fields.length !== 5) return null;
			const sets = [];
			for (let index = 0; index < 5; index++) {
				const [min, max] = FIELD_RANGES[index];
				const set = /* @__PURE__ */ new Set();
				if (!parseField(fields[index], min, max, set)) return null;
				sets.push(set);
			}
			const weekdays = /* @__PURE__ */ new Set();
			for (const day of sets[4]) weekdays.add(day === 7 ? 0 : day);
			return {
				minutes: sets[0],
				hours: sets[1],
				days: sets[2],
				months: sets[3],
				weekdays,
				dayStarred: fields[2].startsWith("*"),
				weekdayStarred: fields[4].startsWith("*")
			};
		}
		/** Whether the expression parses. */
		function isValidCron(expr) {
			return parseCron(expr) !== null;
		}
		/**
		* Compute the next matching instant after `fromMs` strictly greater than it,
		* interpreting the expression's wall clock in `timeZone` (the Host zone when
		* omitted). Returns the ms epoch of the matching minute's start, or undefined
		* when the calendar constraint can never match (for example `0 0 30 2 *`).
		* The five-year horizon includes a full leap cycle, so a valid February 29
		* schedule remains reachable from every non-leap year.
		*
		* Walks candidate year/month/day/hour/minute values straight from the parsed
		* field sets instead of scanning every minute: a sparse expression such as
		* `0 0 29 2 *` used to iterate ~1.5M wall-clock minutes before reaching the
		* next leap day. A candidate wall clock that the zone skips (spring-forward
		* gap) is passed over, which is what makes the gap semantics fall out of the
		* candidate walk rather than needing a separate rule.
		* @param expr - 5-field cron expression.
		* @param fromMs - exclusive lower bound, ms epoch.
		* @param timeZone - explicit IANA zone; defaults to the Host zone.
		* @returns the next trigger instant, or undefined when unreachable.
		*/
		function nextRunAtMs(expr, fromMs, timeZone) {
			const schedule = parseCron(expr);
			if (schedule === null) return void 0;
			if (!hasPossibleCalendarDay(schedule)) return void 0;
			const zone = timeZone ?? resolveHostTimeZone();
			const start = partsInZone(zone, fromMs);
			const limitMs = fromMs + 5 * 366 * 24 * 60 * 60 * 1e3;
			const sortedMinutes = [...schedule.minutes].sort((a, b) => a - b);
			const sortedHours = [...schedule.hours].sort((a, b) => a - b);
			const sortedMonths = [...schedule.months].sort((a, b) => a - b);
			let year = start.year;
			let month = start.month;
			let day = start.day;
			let hour = start.hour;
			let minute = start.minute + 1;
			while (Date.UTC(year, month - 1, 1) <= limitMs + 864e5) {
				for (const candidateMonth of sortedMonths) {
					if (candidateMonth < month) continue;
					const daysInMonth = new Date(Date.UTC(year, candidateMonth, 0)).getUTCDate();
					const dayStart = candidateMonth === month ? day : 1;
					for (let candidateDay = dayStart; candidateDay <= daysInMonth; candidateDay += 1) {
						if (!dayCandidate(schedule, year, candidateMonth, candidateDay)) continue;
						const hourStart = candidateMonth === month && candidateDay === day ? hour : 0;
						for (const candidateHour of sortedHours) {
							if (candidateHour < hourStart) continue;
							const minuteStart = candidateMonth === month && candidateDay === day && candidateHour === hour ? minute : 0;
							for (const candidateMinute of sortedMinutes) {
								if (candidateMinute < minuteStart) continue;
								const time = zonedEpoch(zone, year, candidateMonth, candidateDay, candidateHour, candidateMinute);
								if (time === void 0) continue;
								if (time <= fromMs) continue;
								if (time > limitMs) return void 0;
								return time;
							}
						}
					}
				}
				year += 1;
				month = 1;
				day = 1;
				hour = 0;
				minute = 0;
			}
		}
		/**
		* The Vixie day gate shared by the candidate walk. Both fields restricted is
		* OR; any other combination is AND, because a starred field matches every
		* value and so cannot widen the result.
		*/
		function dayCandidate(schedule, year, month, day) {
			const dayMatches = schedule.days.has(day);
			const weekdayMatches = schedule.weekdays.has(new Date(Date.UTC(year, month - 1, day)).getUTCDay());
			if (!schedule.dayStarred && !schedule.weekdayStarred) return dayMatches || weekdayMatches;
			return dayMatches && weekdayMatches;
		}
		/** Reject impossible month/day pairs without spending the multi-year scan. */
		function hasPossibleCalendarDay(schedule) {
			if (schedule.dayStarred || !schedule.weekdayStarred) return true;
			const maximumDay = /* @__PURE__ */ new Map([
				[1, 31],
				[2, 29],
				[3, 31],
				[4, 30],
				[5, 31],
				[6, 30],
				[7, 31],
				[8, 31],
				[9, 30],
				[10, 31],
				[11, 30],
				[12, 31]
			]);
			for (const month of schedule.months) {
				const maximum = maximumDay.get(month) ?? 0;
				if ([...schedule.days].some((day) => day <= maximum)) return true;
			}
			return false;
		}
		/** Parse one comma-list field into the match set. */
		function parseField(field, min, max, out) {
			if (field === "*") {
				for (let value = min; value <= max; value++) out.add(value);
				return true;
			}
			for (const part of field.split(",")) {
				if (part === "") return false;
				const [range, stepRaw] = part.split("/");
				let low;
				let high;
				if (range === "*") {
					low = min;
					high = max;
				} else if (range.includes("-")) {
					const [a, b] = range.split("-");
					if (a === "" || b === "" || !isDigits(a) || !isDigits(b)) return false;
					low = Number(a);
					high = Number(b);
				} else if (isDigits(range)) {
					low = Number(range);
					high = stepRaw === void 0 ? low : max;
				} else return false;
				if (low < min || high > max || low > high) return false;
				const step = stepRaw === void 0 ? 1 : isDigits(stepRaw) ? Number(stepRaw) : NaN;
				if (!Number.isInteger(step) || step < 1) return false;
				for (let value = low; value <= high; value += step) out.add(value);
			}
			return true;
		}
		function isDigits(value) {
			return /^\d+$/.test(value);
		}
		//#endregion
		//#region src/core/card-defaults.ts
		/** Trim one optional target: blank text means "not set", like every stored pin. */
		function textOf(value) {
			return value?.trim() ?? "";
		}
		/**
		* Resolve the execution targets a new card starts from.
		* @param defaults - the board's configured new-card defaults, if any.
		* @param source - the card this one is created from (a duplicate or a parent), if any.
		* @param picked - what the caller chose explicitly; a non-blank value wins.
		* @returns the four targets, blank where nothing supplies a value.
		*/
		function resolveCardTargets(defaults, source, picked) {
			const defaultMode = textOf(defaults?.mode);
			const defaultPermission = textOf(defaults?.permission);
			const defaultModel = textOf(defaults?.model);
			const defaultEffort = defaultModel === "" ? "" : textOf(defaults?.reasoningEffort);
			const chosen = {
				mode: textOf(picked?.mode),
				permission: textOf(picked?.permission),
				model: textOf(picked?.model),
				reasoningEffort: textOf(picked?.reasoningEffort)
			};
			const copied = source === void 0 ? void 0 : {
				mode: textOf(source.task.mode),
				permission: textOf(source.task.permission),
				model: textOf(source.task.model),
				reasoningEffort: textOf(source.task.reasoningEffort)
			};
			/** The value carried over from the source card, or the board default. */
			const inherited = (key) => {
				const fallback = key === "mode" ? defaultMode : key === "model" ? defaultModel : defaultPermission;
				if (copied === void 0 || key === "permission" && source?.kind === "parent") return fallback;
				return copied[key] === "" ? fallback : copied[key];
			};
			const mode = chosen.mode === "" ? inherited("mode") : chosen.mode;
			const permission = chosen.permission === "" ? inherited("permission") : chosen.permission;
			const model = chosen.model === "" ? inherited("model") : chosen.model;
			let reasoningEffort = chosen.reasoningEffort;
			if (reasoningEffort === "" && chosen.model === "") {
				const sourced = copied === void 0 ? "" : copied.reasoningEffort;
				reasoningEffort = sourced !== "" ? sourced : model !== "" && model === defaultModel ? defaultEffort : "";
			}
			return {
				mode,
				permission,
				model,
				reasoningEffort
			};
		}
		//#endregion
		//#region src/core/use-cases/task-create.ts
		/**
		* Create-task use case: mint a new task from user input, rejecting a blank
		* title and any parent link the lineage gate refuses. Pure ledger transition
		* (no persistence or notify - the controller orchestrates those), so it is
		* unit-testable without any runtime face.
		*/
		/**
		* Apply a create against the current ledger. Returns the new task and the
		* appended ledger, or the unchanged ledger when the title is blank or the
		* requested parent link is refused.
		*
		* The execution targets resolve through {@link resolveCardTargets}: what the
		* caller sent wins, then the parent's own pins, then - only when the caller
		* opted in with `applyCardDefaults` - the deployment's configured new-card
		* defaults. Without the flag the resolution sees no defaults at all, which is
		* exactly the inline parent inheritance this path has always applied. The
		* workspace is not part of that resolution: a subtask still takes the parent's
		* workspace, and the defaults never name one.
		* @param tasks - current ledger.
		* @param input - raw user input (title/description/prompt + optional schedule/parent).
		* @param now - clock instant (ms epoch).
		* @param id - minted task id.
		* @param maxSubtaskDepth - deployment subtask depth limit.
		* @param hostTimeZone - zone a rule that stores no zone of its own follows.
		* @param cardDefaults - the deployment's new-card defaults, read live at creation.
		*/
		function applyCreateTask(tasks, input, now, id, maxSubtaskDepth = 1, hostTimeZone = resolveHostTimeZone(), cardDefaults) {
			if (input.title.trim() === "") return {
				task: void 0,
				tasks,
				error: "title is required"
			};
			const limit = normalizeSubtaskDepth(maxSubtaskDepth);
			let parent;
			if (input.parentId !== void 0) {
				parent = tasks.find((task) => task.id === input.parentId);
				if (parent === void 0) return {
					task: void 0,
					tasks,
					error: "parent task not found"
				};
				if (parent.archivedAt !== void 0) return {
					task: void 0,
					tasks,
					error: "parent task is archived"
				};
				if (taskDepth(tasks, parent.id) + 1 > limit) return {
					task: void 0,
					tasks,
					error: `subtask depth limit (${limit}) exceeded`
				};
			}
			const seed = resolveCardTargets(input.applyCardDefaults === true ? cardDefaults : void 0, parent === void 0 ? void 0 : {
				kind: "parent",
				task: parent
			}, {
				mode: input.mode,
				permission: input.permission,
				model: input.model,
				reasoningEffort: input.reasoningEffort
			});
			let task = createTask({
				...input,
				workspaceId: input.workspaceId ?? parent?.workspaceId,
				mode: seed.mode,
				permission: isTaskPermission(seed.permission) ? seed.permission : void 0,
				model: seed.model,
				reasoningEffort: seed.reasoningEffort
			}, now, id);
			const requested = input.schedule;
			if (requested?.enabled === true) {
				const requestedZone = requested.timeZone;
				if (requestedZone !== void 0 && !isValidTimeZone(requestedZone)) return {
					task: void 0,
					tasks,
					error: "invalid schedule time zone"
				};
				if (requested.mode === "once") {
					const at = requested.at;
					if (at === void 0 || !Number.isInteger(at) || at <= now) return {
						task: void 0,
						tasks,
						error: "invalid schedule instant"
					};
					task = withSchedule(task, {
						enabled: true,
						mode: "once",
						at,
						timeZone: requestedZone,
						nextRunAt: at,
						runCount: 0
					}, now);
				} else {
					const cron = (requested.cron ?? "").trim();
					if (cron !== "" && isValidCron(cron)) {
						const maxRuns = requested.maxRuns;
						if (maxRuns !== void 0 && (!Number.isInteger(maxRuns) || maxRuns < 1)) return {
							task: void 0,
							tasks,
							error: "invalid schedule run cap"
						};
						const nextRunAt = nextRunAtMs(cron, now, requestedZone ?? hostTimeZone);
						if (nextRunAt !== void 0) task = withSchedule(task, {
							enabled: true,
							mode: "cron",
							cron,
							maxRuns,
							timeZone: requestedZone,
							nextRunAt,
							runCount: 0
						}, now);
					}
				}
			}
			return {
				task,
				tasks: [...tasks, task]
			};
		}
		//#endregion
		//#region src/core/use-cases/task-delete.ts
		/**
		* Apply a delete across the ledger. The selection (a task id) is cleared when
		* it matches the removed task, so the UI never lingers on a vanished detail.
		* @param tasks - current ledger.
		* @param selectedTaskId - the currently selected task id (may be undefined).
		* @param id - the task to remove.
		*/
		function applyDeleteTask(tasks, selectedTaskId, id) {
			if (tasks.some((task) => task.parentId === id)) return {
				tasks,
				selectionCleared: false,
				blocked: true
			};
			return {
				tasks: tasks.filter((task) => task.id !== id),
				selectionCleared: selectedTaskId === id,
				blocked: false
			};
		}
		//#endregion
		//#region src/core/use-cases/task-schedule.ts
		/**
		* Schedule use cases: arm/disarm a task's scheduling rule, and record what a
		* due occurrence did to it. Pure ledger transitions (no persistence or notify
		* — the controller orchestrates those). Validation and next-run computation
		* live here, sharing the core cron parser (schedule.ts) and the withSchedule
		* transition.
		*
		* A rule is either a recurring cron rule or a single planned instant, and
		* either kind may be capped by a run budget. The counter (`runCount`) moves
		* only when the Host actually opened an execution; a skipped occurrence
		* (busy, unconfirmed permission, missed instant, unreachable plan) moves the
		* rule without consuming its budget.
		*/
		/**
		* Set an on-board task's scheduling rule. An unknown or archived task, an
		* unusable zone, a blank or invalid cron, a one-shot with no usable instant,
		* a one-shot armed in the past, and a run cap that is not a positive integer
		* are all rejected (state untouched). An enabled rule computes its next run
		* instant immediately — a one-shot's next instant IS its planned instant — and
		* a disabled rule carries none.
		*
		* Arming a rule that was not enabled, or switching its kind, starts a fresh
		* budget: the run counter and any previous stop/skip record are cleared. Edits
		* to a live rule (expression, zone, cap) keep the consumed count, so an
		* already-spent budget can never silently reset and overrun.
		* @param tasks - current ledger.
		* @param id - the task to schedule.
		* @param patch - rule fields to change (absent fields keep their current value).
		* @param now - clock instant (ms epoch).
		* @param hostTimeZone - zone a rule with no stored zone follows.
		*/
		function applySetSchedule(tasks, id, patch, now, hostTimeZone) {
			const task = tasks.find((candidate) => candidate.id === id);
			if (task === void 0 || task.archivedAt !== void 0) return {
				tasks,
				applied: false
			};
			const current = task.schedule;
			const mode = patch.mode ?? current?.mode ?? "cron";
			const timeZone = patch.timeZone === void 0 ? current?.timeZone : patch.timeZone ?? void 0;
			if (timeZone !== void 0 && !isValidTimeZone(timeZone)) return {
				tasks,
				applied: false
			};
			const enabled = patch.enabled ?? current?.enabled ?? false;
			const restart = enabled && current?.enabled !== true || (current?.mode ?? "cron") !== mode;
			const runCount = restart ? 0 : current?.runCount ?? 0;
			const effectiveZone = timeZone ?? hostTimeZone;
			const cleared = restart ? {
				endedAt: void 0,
				endedReason: void 0,
				skippedAt: void 0,
				skippedReason: void 0
			} : {
				endedAt: current?.endedAt,
				endedReason: current?.endedReason,
				skippedAt: current?.skippedAt,
				skippedReason: current?.skippedReason
			};
			if (mode === "once") {
				const at = patch.at ?? current?.at;
				if (at === void 0 || !Number.isInteger(at)) return {
					tasks,
					applied: false
				};
				if (enabled && at <= now) return {
					tasks,
					applied: false
				};
				return {
					tasks: tasks.map((candidate) => candidate.id !== id ? candidate : withSchedule(candidate, {
						enabled,
						mode: "once",
						at,
						cron: void 0,
						maxRuns: void 0,
						timeZone: timeZone ?? void 0,
						nextRunAt: enabled ? at : void 0,
						runCount,
						...cleared
					}, now)),
					applied: true
				};
			}
			const cron = (patch.cron ?? current?.cron ?? "").trim();
			if (cron === "" || !isValidCron(cron)) return {
				tasks,
				applied: false
			};
			const maxRuns = ("maxRuns" in patch ? patch.maxRuns : current?.maxRuns) ?? void 0;
			if (maxRuns !== void 0 && (!Number.isInteger(maxRuns) || maxRuns < 1)) return {
				tasks,
				applied: false
			};
			const spent = maxRuns !== void 0 && runCount >= maxRuns;
			const armed = enabled && !spent;
			const nextRunAt = armed ? nextRunAtMs(cron, now, effectiveZone) : void 0;
			if (armed && nextRunAt === void 0) return {
				tasks,
				applied: false
			};
			const exhausted = enabled && spent;
			return {
				tasks: tasks.map((candidate) => candidate.id !== id ? candidate : withSchedule(candidate, {
					enabled: armed,
					mode: "cron",
					cron,
					at: void 0,
					maxRuns,
					timeZone: timeZone ?? void 0,
					nextRunAt,
					runCount,
					...exhausted ? {
						endedAt: now,
						endedReason: "limit"
					} : cleared
				}, now)),
				applied: true
			};
		}
		/**
		* Roll a task's schedule rule forward (legacy pure-controller seam): persist
		* the next due instant and the trigger instant. No-op for tasks without a rule.
		* @param tasks - current ledger.
		* @param id - the task to roll forward.
		* @param nextRunAt - next due instant (may be undefined to clear).
		* @param lastTriggeredAt - the trigger instant of this run.
		* @param now - clock instant (ms epoch).
		*/
		function applyScheduleNextRun(tasks, id, nextRunAt, lastTriggeredAt, now) {
			return tasks.map((task) => task.id === id && task.archivedAt === void 0 && task.schedule !== void 0 ? withSchedule(task, {
				nextRunAt,
				lastTriggeredAt
			}, now) : task);
		}
		//#endregion
		//#region src/core/use-cases/task-parent.ts
		/**
		* Parent-link use case: attach an existing on-board task under another as a
		* subtask, or detach it back to the root. The lineage gate is the same one
		* creation uses (unknown or archived parent, self, cycle, depth), so the two
		* ways into the tree cannot disagree. Pure ledger transition.
		*/
		/** Host error text per refusal reason (the wire carries the same strings). */
		const REJECTION_TEXT = {
			"unknown-task": "task not found",
			"unknown-parent": "parent task not found",
			"archived-parent": "parent task is archived",
			"self-parent": "a task cannot be its own parent",
			"cycle": "a task cannot be attached under its own subtask",
			"depth-exceeded": "subtask depth limit exceeded"
		};
		/**
		* Attach or detach one task. A null (or blank) parent detaches, which is always
		* allowed for a known on-board task; attaching validates the whole chain so a
		* cyclic or too-deep ledger can never be stored.
		* @param tasks - current ledger.
		* @param id - the task being moved.
		* @param parentId - the new parent, or null to detach.
		* @param now - clock instant (ms epoch).
		* @param maxSubtaskDepth - deployment subtask depth limit.
		*/
		function applySetParent(tasks, id, parentId, now, maxSubtaskDepth = 1) {
			const task = tasks.find((candidate) => candidate.id === id);
			if (task === void 0) return {
				tasks,
				applied: false,
				error: REJECTION_TEXT["unknown-task"]
			};
			if (task.archivedAt !== void 0) return {
				tasks,
				applied: false,
				error: "archived task is read-only"
			};
			if (task.executions.some((execution) => execution.endedAt === void 0)) return {
				tasks,
				applied: false,
				error: "running task cannot be re-parented"
			};
			const check = checkParentLink(tasks, id, parentId, normalizeSubtaskDepth(maxSubtaskDepth));
			if (!check.ok) return {
				tasks,
				applied: false,
				error: REJECTION_TEXT[check.reason ?? "unknown-task"]
			};
			const nextParentId = parentId === null || parentId === "" ? void 0 : parentId;
			if (nextParentId === task.parentId) return {
				tasks: [...tasks],
				applied: true
			};
			return {
				tasks: tasks.map((candidate) => candidate.id === id ? {
					...candidate,
					parentId: nextParentId,
					updatedAt: now
				} : candidate),
				applied: true
			};
		}
		//#endregion
		//#region src/core/use-cases/task-tag.ts
		/**
		* Label-management use cases (issue: labels could not be cleaned up).
		*
		* A label lives on every task that carries it, so renaming or removing one is a
		* ledger-wide edit, not a task edit: the board's label row is the union of the
		* labels in use, and without these two transitions a label created by an
		* afternoon experiment stayed on the board forever.
		*
		* Both transitions are pure ledger rewrites (no persistence, no notify — the
		* controller and the Host ledger orchestrate those), and both are idempotent:
		* a label that no task carries changes nothing and reports no error for the
		* delete path (the desired end state already holds), while a rename from an
		* unknown label is refused so a stale tab cannot silently do nothing.
		*
		* Renaming onto a name that is already in use MERGES the two: a task carrying
		* both keeps the row it already had (with its execution hint) and loses the
		* duplicate, which is the only reading that cannot lose a hint the user typed.
		*
		* Clearing up is the third ledger-wide transition, and it is a SELECTION rather
		* than a fourth rewrite: {@link cleanupCandidates} names the labels that are
		* both rarely used and attached only to finished tasks, and each of them then
		* leaves through {@link applyDeleteTag} like any other delete. One delete path,
		* one meaning — a label never disappears by a second rule written beside the
		* first.
		*/
		/** Trim a label name the way creation does. */
		function normalizeName(value) {
			return value.trim();
		}
		/** Whether any task in the ledger carries this label. */
		function carries(tasks, name) {
			return collectKnownTags(tasks).some((tag) => tag.name === name);
		}
		/**
		* Rename one label everywhere, merging into an existing label of the target
		* name. Every touched task gets a fresh updatedAt; untouched tasks keep theirs.
		* @param tasks - current ledger.
		* @param from - the label to rename.
		* @param to - the new name (an existing name merges the two labels).
		* @param now - clock instant (ms epoch).
		* @returns the rewritten ledger, or a refusal.
		*/
		function applyRenameTag(tasks, from, to, now) {
			const source = normalizeName(from);
			const target = normalizeName(to);
			if (source === "") return {
				tasks,
				changed: false,
				error: "a label name is required"
			};
			if (target === "") return {
				tasks,
				changed: false,
				error: "a label name is required"
			};
			if (target.length > 32) return {
				tasks,
				changed: false,
				error: "label name is too long"
			};
			if (source === target) return {
				tasks,
				changed: false
			};
			if (!carries(tasks, source)) return {
				tasks,
				changed: false,
				error: "label not found"
			};
			let changed = false;
			const next = tasks.map((task) => {
				const tags = task.tags;
				if (tags === void 0 || !tags.some((tag) => tag.name === source)) return task;
				changed = true;
				const hasTarget = tags.some((tag) => tag.name === target);
				const merged = [];
				for (const tag of tags) {
					if (hasTarget && tag.name === source) continue;
					const name = tag.name === source ? target : tag.name;
					if (merged.some((entry) => entry.name === name)) continue;
					merged.push(name === tag.name ? tag : {
						...tag,
						name
					});
				}
				return {
					...task,
					tags: normalizeTags(merged),
					updatedAt: now
				};
			});
			return {
				tasks: changed ? next : tasks,
				changed
			};
		}
		/**
		* Remove one label from every task that carries it. Archived cards are included:
		* the board's label row draws from the whole ledger, so a label left on an
		* archived card would come straight back into the filter.
		* @param tasks - current ledger.
		* @param name - the label to remove.
		* @param now - clock instant (ms epoch).
		* @returns the rewritten ledger.
		*/
		function applyDeleteTag(tasks, name, now) {
			const target = normalizeName(name);
			if (target === "") return {
				tasks,
				changed: false,
				error: "a label name is required"
			};
			let changed = false;
			const next = tasks.map((task) => {
				const tags = task.tags;
				if (tags === void 0 || !tags.some((tag) => tag.name === target)) return task;
				changed = true;
				return {
					...task,
					tags: normalizeTags(tags.filter((tag) => tag.name !== target)),
					updatedAt: now
				};
			});
			return {
				tasks: changed ? next : tasks,
				changed
			};
		}
		/**
		* Labels that are both rarely used and finished with: fewer tasks carry them
		* than `threshold`, and every one of those tasks is done or failed.
		*
		* The judgement reads the whole ledger it is given — the board's label row and
		* the archive draw from the same set, so an archived card counts towards a
		* label's usage and can keep it alive on its own. Archiving alone decides
		* nothing: an archived card in a finished column lets its label through, while
		* an archived card still in backlog, todo or running holds it back, because a
		* label that live work still points at is not junk.
		*
		* A non-finite threshold selects nothing (a missing number has no reading that
		* is safe to act on); a threshold at or below one selects nothing either, since
		* a label by definition sits on at least one task and none can carry fewer.
		*
		* Order follows {@link collectKnownTags}, which is the order the manager lists
		* labels in, and the count is the same number the manager shows per label.
		* @param tasks - the whole ledger (board and archive).
		* @param threshold - exclusive upper bound on the usage count.
		* @returns the labels a cleanup may remove, in listing order.
		*/
		function cleanupCandidates(tasks, threshold) {
			if (!Number.isFinite(threshold)) return [];
			const counts = /* @__PURE__ */ new Map();
			const unfinished = /* @__PURE__ */ new Set();
			for (const task of tasks) {
				const settled = task.status === "done" || task.status === "failed";
				for (const tag of task.tags ?? []) {
					counts.set(tag.name, (counts.get(tag.name) ?? 0) + 1);
					if (!settled) unfinished.add(tag.name);
				}
			}
			const candidates = [];
			for (const tag of collectKnownTags(tasks)) {
				const count = counts.get(tag.name) ?? 0;
				if (count >= threshold || unfinished.has(tag.name)) continue;
				candidates.push({
					name: tag.name,
					count
				});
			}
			return candidates;
		}
		//#endregion
		//#region src/core/use-cases/task-update.ts
		/**
		* Update-task use case: apply an editable-field patch (title/description/
		* prompt plus the execution targets workspaceId/mode/permission) with a
		* fresh updatedAt. Pure ledger transition (no persistence or notify — the
		* controller orchestrates those).
		*
		* An explicit `undefined` in the patch clears the field (the task falls
		* back to the runtime default); an unknown permission string is ignored so
		* stale UI can never persist a value the execution service rejects.
		*/
		/**
		* The fields that freeze with the first run. Split by what keeps them honest:
		*
		* - The CONTENT fields stay editable between runs because every execution
		*   record captures the prompt/title snapshot it was opened with (see
		*   `startExecution`), so a post-run edit changes only the next run, never
		*   the audit trail.
		* - The ATTACHMENTS freeze at the first run and stay frozen: they are binary
		*   references the record does not snapshot, and a card whose first run
		*   already consumed an image keeps that image — the record of what ran
		*   stays what it was. `canEditTaskAttachments` owns that boundary.
		*/
		const TASK_CONTENT_FIELDS = [
			"title",
			"description",
			"prompt"
		];
		[...TASK_CONTENT_FIELDS];
		/**
		* Whether a task's content may still be edited: the task must be on-board
		* (not archived) and must not have an open execution. Settled history does
		* NOT lock the card: new execution records carry the prompt/title snapshot
		* they were opened with (`promptSnapshot`/`titleSnapshot`), so a
		* post-run edit changes only the next run, never the audit trail. The run,
		* not the column, stays the trigger: a card parked in 'running' by hand has
		* nothing recorded yet and stays editable, and a card mid-run is locked
		* until its execution settles.
		*/
		function canEditTaskContent(task) {
			return task.archivedAt === void 0 && !hasOpenExecution(task);
		}
		/** Keep an unknown permission string from entering the ledger. */
		function normalizePermission(current, value) {
			if (value === void 0) return void 0;
			return isTaskPermission(value) ? value : current;
		}
		/**
		* Apply an update across the ledger. Tasks that do not match the id are left
		* untouched; the matched task receives the patch plus a fresh updatedAt.
		* @param tasks - current ledger.
		* @param id - the task to update.
		* @param patch - editable-field changes.
		* @param now - clock instant (ms epoch).
		*/
		function applyUpdateTask(tasks, id, patch, now) {
			return tasks.map((task) => {
				if (task.id !== id) return task;
				const { freeze: freezePatch, handover: handoverPatch, tags: tagsPatch, attachments: attachmentsPatch, ...rest } = patch;
				const workspaceId = "workspaceId" in patch ? normalizeTargetId(patch.workspaceId) : void 0;
				const mode = "mode" in patch ? normalizeTargetId(patch.mode) : void 0;
				const permission = "permission" in patch ? normalizePermission(task.permission, patch.permission) : void 0;
				const model = "model" in patch ? normalizeTargetId(patch.model) : void 0;
				const reasoningEffort = "reasoningEffort" in patch ? normalizeTargetId(patch.reasoningEffort) : void 0;
				const next = {
					...task,
					...rest,
					updatedAt: now
				};
				for (const field of TASK_CONTENT_FIELDS) {
					if (!(field in patch)) continue;
					const value = patch[field];
					next[field] = value === void 0 ? task[field] : value.trim();
				}
				next.freeze = freezePatch == null ? void 0 : freezeOf(freezePatch, now);
				next.handover = handoverPatch == null ? void 0 : {
					...handoverPatch,
					bundledAt: now
				};
				if ("tags" in patch) next.tags = tagsPatch == null ? void 0 : normalizeTags(tagsPatch);
				if ("attachments" in patch) next.attachments = attachmentsPatch == null ? void 0 : normalizeAttachments(attachmentsPatch);
				if ("permission" in patch && patch.permission !== void 0 && patch.permission !== task.permission || "handover" in patch) next.permissionConfirmedAt = void 0;
				if ("reuseSession" in patch) next.reuseSession = patch.reuseSession === true ? true : void 0;
				if (workspaceId !== void 0 || "workspaceId" in patch) next.workspaceId = workspaceId;
				if (mode !== void 0 || "mode" in patch) next.mode = mode;
				if (permission !== void 0 || "permission" in patch) next.permission = permission;
				if (model !== void 0 || "model" in patch) next.model = model;
				if (reasoningEffort !== void 0 || "reasoningEffort" in patch) next.reasoningEffort = reasoningEffort;
				return next;
			});
		}
		//#endregion
		//#region src/core/controller.ts
		function currentOf(sessions) {
			return sessions?.current();
		}
		/** Stable id shared by the board's sidebar panel row and its main-slot page. */
		const TASK_BOARD_PANEL_ID = "task-board";
		/** The selected task (resolved from the ledger), or undefined. */
		function selectedTaskOf(snapshot) {
			if (snapshot.selectedTaskId === void 0) return void 0;
			return snapshot.tasks.find((task) => task.id === snapshot.selectedTaskId);
		}
		function randomUuid() {
			const randomUUID = globalThis.crypto?.randomUUID;
			if (randomUUID !== void 0) return randomUUID.call(globalThis.crypto);
			const bytes = globalThis.crypto?.getRandomValues(/* @__PURE__ */ new Uint8Array(16));
			if (bytes === void 0) return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
			bytes[6] = bytes[6] & 15 | 64;
			bytes[8] = bytes[8] & 63 | 128;
			const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
			return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
		}
		function messageOf(error) {
			return error instanceof Error ? error.message : String(error);
		}
		/**
		* Board controller (see module doc). All mutations bump the snapshot and
		* persist through the store; UI and DOM mounts subscribe and re-render.
		*/
		var BoardController = class {
			deps;
			tasks = [];
			boardOpen = false;
			archiveView = false;
			selectedTaskId;
			executionOptions = {
				workspaces: [],
				presets: [],
				models: []
			};
			workspaceCreator;
			listeners = /* @__PURE__ */ new Set();
			disposers = [];
			now;
			uuid;
			pendingTaskIds = /* @__PURE__ */ new Set();
			taskQueues = /* @__PURE__ */ new Map();
			transportError;
			hostState;
			/** Provider visibility predicates (immutable array; replaced on change). */
			visibility = [];
			/** Provider source-group selectors (immutable array; replaced on change). */
			grouping = [];
			remoteSubscribed = false;
			remoteInitialization;
			/** @param deps - store and the sessions navigation face. */
			constructor(deps) {
				this.deps = deps;
				this.now = deps.now ?? (() => Date.now());
				this.uuid = deps.uuid ?? randomUuid;
			}
			/** Load the persisted ledger and start the navigation/status subscriptions. */
			start() {
				this.tasks = this.deps.store.load();
				if (this.deps.transport !== void 0) this.initializeRemote();
				const unsubscribeExternal = this.deps.transport === void 0 ? this.deps.store.subscribeExternal?.(() => {
					this.tasks = this.deps.store.load();
					this.notify();
				}) : void 0;
				if (unsubscribeExternal !== void 0) this.disposers.push(unsubscribeExternal);
				this.disposers.push(this.deps.sessions.subscribe(() => {
					this.onSessionsChanged();
				}));
				this.notify();
			}
			/** Stop all subscriptions and drop retained state (idempotent). */
			dispose() {
				for (const dispose of this.disposers.splice(0)) dispose();
				this.listeners.clear();
			}
			getSnapshot() {
				return {
					tasks: this.tasks,
					boardOpen: this.boardOpen,
					archiveView: this.archiveView,
					selectedTaskId: this.selectedTaskId,
					executionOptions: this.executionOptions,
					pendingTaskIds: [...this.pendingTaskIds],
					...this.workspaceCreator === void 0 ? {} : { canCreateWorkspace: true },
					...typeof this.deps.transport?.parseDraft === "function" ? { canParseTask: true } : {},
					...this.transportError === void 0 ? {} : { transportError: this.transportError },
					...this.hostState === void 0 ? {} : { host: this.hostState },
					visibility: this.visibility,
					grouping: this.grouping,
					...this.hostState?.extensions === void 0 ? {} : { extensions: this.hostState.extensions }
				};
			}
			/**
			* Register one card-visibility predicate. The returned disposer removes it;
			* both changes notify subscribers so the board re-renders.
			*/
			registerVisibility(predicate) {
				this.visibility = [...this.visibility, predicate];
				this.notify();
				return () => {
					const next = this.visibility.filter((candidate) => candidate !== predicate);
					if (next.length === this.visibility.length) return;
					this.visibility = next;
					this.notify();
				};
			}
			/** Register one source-group selector; registration order breaks ownership ties. */
			registerGrouping(selector) {
				this.grouping = [...this.grouping, selector];
				this.notify();
				return () => {
					const next = this.grouping.filter((candidate) => candidate !== selector);
					if (next.length === this.grouping.length) return;
					this.grouping = next;
					this.notify();
				};
			}
			/**
			* Deliver one provider action through the board's same-origin channel. A
			* board without a Host transport (the legacy in-memory path) refuses it.
			*/
			async dispatchExtension(request) {
				if (this.deps.transport === void 0) return false;
				const action = {
					kind: "extension-action",
					extensionId: request.extensionId,
					action: request.action,
					...request.taskId === void 0 ? {} : { taskId: request.taskId },
					...request.payload === void 0 ? {} : { payload: request.payload }
				};
				return await this.commitRemote(action, request.taskId);
			}
			subscribe(fn) {
				this.listeners.add(fn);
				return () => {
					this.listeners.delete(fn);
				};
			}
			/** Whether production mutations are confirmed by the Host transport. */
			isHostBacked() {
				return this.deps.transport !== void 0;
			}
			/** Retry initial migration/state synchronization after an explicit Host error. */
			async retryHostSync() {
				return await this.initializeRemote();
			}
			/**
			* Re-read the authoritative Host snapshot.
			*
			* The board's volatile deployment configuration — the new-card defaults among
			* it — is republished the moment the settings document is written, but the SSE
			* frame that republish emits carries the value as of BEFORE the write (the
			* loader hands the update to the fiber while the new document is not yet
			* visible to it), so a mirror that followed frames alone would stay one edit
			* behind and the create dialog would prefill from the previous defaults for
			* the rest of the session. The surface that owns the write asks for the
			* snapshot again instead of trusting the frame.
			*/
			refreshHostState() {
				this.refreshRemote();
			}
			/**
			* Show the board. The layout owns which panel the center column renders, so
			* the state flip and the panel selection travel together here; a composition
			* with no layout face (tests, a shell-less host) still flips the state.
			*
			* The selection is requested AFTER the snapshot flips so a subscriber
			* rendering against `boardOpen` never observes "open" while the shell still
			* shows the conversation.
			*/
			openBoard() {
				if (this.boardOpen) return;
				this.boardOpen = true;
				this.notify();
				this.selectPanel(TASK_BOARD_PANEL_ID);
			}
			/**
			* Return the center column to the conversation. The layout's own selection is
			* the source of truth for what the column renders, so this asks for the
			* conversation explicitly rather than only clearing local state.
			*/
			closeBoard() {
				this.boardOpen = false;
				this.notify();
				this.selectPanel(null);
			}
			toggleBoard() {
				if (this.boardOpen) this.closeBoard();
				else this.openBoard();
			}
			/**
			* Reflect a panel selection that came from OUTSIDE this controller (the user
			* clicked another sidebar row, or the layout dropped the panel id). Keeps
			* `boardOpen` aligned with what the column actually shows without asking the
			* layout to select anything back.
			* @param panelId - the layout's current panel id, or null for the conversation.
			*/
			syncPanelSelection(panelId) {
				const open = panelId === TASK_BOARD_PANEL_ID;
				if (open === this.boardOpen) return;
				this.boardOpen = open;
				this.notify();
			}
			/** Ask the layout to select a panel; a shell that serves no layout face is a no-op. */
			selectPanel(panelId) {
				try {
					this.deps.panel?.select(panelId);
				} catch {}
			}
			/**
			* Switch between the kanban columns and the archive view. Leaving the
			* archive view with an archived task still selected closes the selection —
			* the detail overlay must not linger over a task that is off-board.
			*/
			toggleArchiveView() {
				this.archiveView = !this.archiveView;
				if (!this.archiveView && this.selectedTaskId !== void 0) {
					if (this.tasks.find((task) => task.id === this.selectedTaskId)?.archivedAt !== void 0) this.selectedTaskId = void 0;
				}
				this.notify();
			}
			openTask(id) {
				if (this.tasks.some((task) => task.id === id)) {
					this.selectedTaskId = id;
					this.notify();
				}
			}
			closeTask() {
				if (this.selectedTaskId === void 0) return;
				this.selectedTaskId = void 0;
				this.notify();
			}
			createTask(input) {
				const id = this.uuid();
				const { task, tasks } = applyCreateTask(this.tasks, input, this.now(), id, this.mirrorDepth(), void 0, this.hostState?.cardDefaults);
				if (task === void 0) return void 0;
				this.tasks = [...tasks];
				this.persistAndNotify();
				return task;
			}
			/** Create through the Host and expose the task only after confirmation. */
			async createTaskConfirmed(input) {
				if (this.deps.transport === void 0) return this.createTask(input);
				const id = this.uuid();
				if (applyCreateTask(this.tasks, input, this.now(), id, this.mirrorDepth(), void 0, this.hostState?.cardDefaults).task === void 0) return void 0;
				return await this.commitRemote({
					kind: "create",
					id,
					input
				}, id) ? this.tasks.find((task) => task.id === id) : void 0;
			}
			/**
			* Apply an editable-field patch (task content + execution targets).
			* Host-backed: the Host ledger owns the fail-closed checks (the content of
			* an executed task is read-only) and confirms the mutation, so the resolved
			* value reflects whether the Host accepted it; the legacy in-memory path
			* applies and persists synchronously.
			* @returns true when the patch was accepted by the authority.
			*/
			async updateTask(id, patch) {
				if (this.deps.transport !== void 0) return await this.commitRemote({
					kind: "update",
					taskId: id,
					patch
				}, id);
				this.tasks = [...applyUpdateTask(this.tasks, id, patch, this.now())];
				this.persistAndNotify();
				return true;
			}
			/**
			* Replace (a part of) the picker option sets the UI feeds (workspace list
			* and agent-preset roster come from the runtime, not the ledger).
			*/
			setExecutionOptions(patch) {
				this.executionOptions = {
					...this.executionOptions,
					...patch
				};
				this.notify();
			}
			/** Wire (or clear) the runtime's project registration face (issue #1536). */
			setWorkspaceCreator(creator) {
				this.workspaceCreator = creator;
				this.notify();
			}
			/**
			* Register an existing host directory as a DSH project, exactly as the GUI's
			* own "add project" does; the runtime's failure message surfaces unchanged.
			*/
			async createWorkspace(path) {
				if (this.workspaceCreator === void 0) throw new Error("workspace creation is unavailable");
				return await this.workspaceCreator(path);
			}
			/** Whether this deployment can parse pasted text into task fields (issue #1540). */
			canParseTask() {
				return typeof this.deps.transport?.parseDraft === "function";
			}
			/**
			* Parse pasted text into task fields through the Host. The transport already
			* phrases every failure for the user, so its message surfaces unchanged.
			*/
			async parseTaskDraft(request, signal) {
				const transport = this.deps.transport;
				const parse = transport?.parseDraft;
				if (transport === void 0 || parse === void 0) throw new Error("task parsing is unavailable");
				return await parse.call(transport, request, signal);
			}
			/**
			* Upload one attachment into the Host's attachment storage.
			*
			* The form calls this when the card is SAVED, never when a file is picked:
			* a staged file is a local preview until the card is really saved.
			* @param file - the picked file.
			* @param kind - whether the file is stored as an image or verbatim.
			* @returns the metadata the Host computed, or undefined when this
			*   deployment serves no attachment storage.
			*/
			async uploadAttachment(file, kind) {
				const transport = this.deps.transport;
				const upload = transport?.uploadAttachment;
				if (transport === void 0 || upload === void 0) return void 0;
				return await upload.call(transport, file, kind);
			}
			moveTask(id, status) {
				if (this.deps.transport !== void 0) {
					this.commitRemote({
						kind: "move",
						taskId: id,
						status
					}, id);
					return;
				}
				this.tasks = this.tasks.map((task) => task.id === id ? withStatus(task, status, this.now()) : task);
				this.persistAndNotify();
			}
			deleteTask(id) {
				if (this.deps.transport !== void 0) {
					this.commitRemote({
						kind: "delete",
						taskId: id
					}, id);
					return;
				}
				const { tasks, selectionCleared } = applyDeleteTask(this.tasks, this.selectedTaskId, id);
				this.tasks = [...tasks];
				if (selectionCleared) this.selectedTaskId = void 0;
				this.persistAndNotify();
			}
			/**
			* Archive a task from any status but `running`, whose lifecycle the runner
			* keeps exclusive ownership of until it settles.
			* @returns true when applied.
			*/
			archiveTask(id) {
				const { tasks, archived } = applyArchiveTask(this.tasks, id, this.now(), this.mirrorDepth());
				if (!archived) return false;
				if (this.deps.transport !== void 0) {
					this.commitRemote({
						kind: "archive",
						taskId: id
					}, id);
					return true;
				}
				this.tasks = [...tasks];
				this.persistAndNotify();
				return true;
			}
			/**
			* Attach an existing task under a parent (or detach it with a null parent)
			* through the Host. The lineage gate — parent exists and is on-board, no
			* cycle, depth within the deployment limit — belongs to the Host; a refusal
			* surfaces through the transport error like every other rejected action.
			* @returns true when the link was accepted by the authority.
			*/
			async setParent(id, parentId) {
				if (this.deps.transport === void 0) {
					const result = applySetParent(this.tasks, id, parentId, this.now(), this.mirrorDepth());
					if (!result.applied) return false;
					this.tasks = [...result.tasks];
					this.persistAndNotify();
					return true;
				}
				return await this.commitRemote({
					kind: "set-parent",
					taskId: id,
					parentId
				}, id);
			}
			/** Restore an archived task back onto the board (same status column). */
			restoreTask(id) {
				const { tasks, archived } = applyRestoreTask(this.tasks, id, this.now(), this.mirrorDepth());
				if (!archived) return false;
				if (this.deps.transport !== void 0) {
					this.commitRemote({
						kind: "restore",
						taskId: id
					}, id).then((restored) => {
						if (restored && this.selectedTaskId === id) this.closeTask();
					});
					return true;
				}
				this.tasks = [...tasks];
				if (this.selectedTaskId === id) this.selectedTaskId = void 0;
				this.persistAndNotify();
				return true;
			}
			/**
			* Rename one label across the whole ledger; a name already in use merges the
			* two labels. Host-backed: the ledger owns the transition and confirms it, so
			* the board's label row reflects whether the Host accepted the edit.
			* @returns true when the edit was accepted by the authority.
			*/
			async renameTag(from, to) {
				if (this.deps.transport !== void 0) return await this.commitRemote({
					kind: "rename-tag",
					from,
					to
				});
				const result = applyRenameTag(this.tasks, from, to, this.now());
				if (result.error !== void 0) return false;
				if (result.changed) {
					this.tasks = [...result.tasks];
					this.persistAndNotify();
				}
				return true;
			}
			/**
			* Remove one label from every task that carries it, board and archive alike —
			* the board's label row is drawn from the whole ledger, so a label left on an
			* archived card would come straight back.
			* @returns true when the edit was accepted by the authority.
			*/
			async deleteTag(name) {
				if (this.deps.transport !== void 0) return await this.commitRemote({
					kind: "delete-tag",
					name
				});
				const result = applyDeleteTag(this.tasks, name, this.now());
				if (result.error !== void 0) return false;
				if (result.changed) {
					this.tasks = [...result.tasks];
					this.persistAndNotify();
				}
				return true;
			}
			/**
			* Update a task's schedule rule. An unusable plan (blank or invalid cron, a
			* one-shot with no future instant, a non-positive run cap) is rejected
			* (returns false, state untouched). When the rule ends up enabled the next
			* run instant is computed immediately — a one-shot's next instant IS its
			* planned instant — and a disabled rule carries none. Delegates the domain
			* transition to the schedule use case.
			* @param id - the task to schedule.
			* @param patch - fields to change (absent fields keep their current value).
			* @returns true when applied, false when rejected (unknown task / unusable plan).
			*/
			setSchedule(id, patch) {
				const hostTimeZone = this.hostState?.scheduler.timeZone ?? resolveHostTimeZone();
				const { tasks, applied } = applySetSchedule(this.tasks, id, patch, this.now(), hostTimeZone);
				if (!applied) return false;
				if (this.deps.transport !== void 0) {
					this.commitRemote({
						kind: "set-schedule",
						taskId: id,
						patch
					}, id);
					return true;
				}
				this.tasks = [...tasks];
				this.persistAndNotify();
				return true;
			}
			/**
			* Legacy pure-controller seam retained for migration-focused tests. The
			* production browser never rolls schedules; the Host ledger owns them.
			*/
			applyScheduleNextRun(id, nextRunAt, lastTriggeredAt) {
				const next = applyScheduleNextRun(this.tasks, id, nextRunAt, lastTriggeredAt, this.now());
				this.tasks = [...next];
				this.persistAndNotify();
			}
			/**
			* Reload the legacy v1 store without notifying subscribers. Production v2
			* reads Host snapshots instead; this remains only for isolated legacy tests.
			*/
			reloadFromStore() {
				this.tasks = this.deps.store.load();
			}
			/**
			* Jump to an execution's session transcript. Selecting the session changes
			* `current`, which closes the board (the conversation view takes over).
			* @param sessionId - the execution session to open.
			*/
			openSession(sessionId) {
				this.closeBoard();
				this.deps.sessions.open(sessionId);
			}
			/**
			* Request a Host execution for a task: the Host ledger owns the running
			* transition, the execution record, and the settlement. A second call
			* while the task is already running is ignored; without a Host transport
			* the run is refused (returns false).
			*/
			async runTask(id) {
				const task = this.tasks.find((candidate) => candidate.id === id);
				if (task === void 0 || task.archivedAt !== void 0 || hasOpenExecution(task)) return false;
				if (this.deps.transport === void 0) return false;
				return await this.commitRemote({
					kind: "run",
					taskId: id
				}, id, currentOf(this.deps.sessions));
			}
			/**
			* Confirm a card's above-default permission binding through the Host
			* (resolves the pending-confirmation transaction; no-op otherwise).
			*/
			async confirmPermission(id) {
				if (this.tasks.find((candidate) => candidate.id === id) === void 0) return false;
				if (this.deps.transport === void 0) {
					this.tasks = this.tasks.map((candidate) => candidate.id === id ? {
						...candidate,
						permissionConfirmedAt: this.now(),
						updatedAt: this.now()
					} : candidate);
					this.persistAndNotify();
					return true;
				}
				return await this.commitRemote({
					kind: "confirm-permission",
					taskId: id
				}, id);
			}
			/** Re-run a settled task through the Host (the Host replans and executes). */
			async rerunTask(id) {
				const task = this.tasks.find((candidate) => candidate.id === id);
				if (task === void 0 || task.archivedAt !== void 0) return;
				if (this.deps.transport === void 0) return;
				await this.commitRemote({
					kind: "rerun",
					taskId: id
				}, id, currentOf(this.deps.sessions));
			}
			/**
			* Session-list notifications fire for all kinds of incidental churn
			* (background navigation, the Host runner creating and selecting a fresh
			* execution session, settlement, other plugins), so closing on `current`
			* changes would evict the board without the user asking. The board closes
			* only on explicit user navigation: selecting another panel (the layout owns
			* selection, and `syncPanelSelection` follows it) or the board's own actions
			* (openSession / close). Keeping the hook preserves the subscription
			* contract for future listeners.
			*/
			onSessionsChanged() {}
			persistAndNotify() {
				if (this.deps.transport === void 0) this.deps.store.save(this.tasks);
				this.notify();
			}
			async commitRemote(action, taskId, initiator) {
				if (this.deps.transport === void 0) return true;
				if (taskId === void 0) return await this.performRemote(action, initiator);
				const operation = (this.taskQueues.get(taskId) ?? Promise.resolve()).catch(() => {}).then(async () => await this.performRemote(action, initiator));
				const tail = operation.then(() => {}, () => {});
				this.taskQueues.set(taskId, tail);
				this.pendingTaskIds.add(taskId);
				this.notify();
				try {
					return await operation;
				} finally {
					if (this.taskQueues.get(taskId) === tail) {
						this.taskQueues.delete(taskId);
						this.pendingTaskIds.delete(taskId);
						this.notify();
					}
				}
			}
			async performRemote(action, initiator) {
				const transport = this.deps.transport;
				if (transport === void 0) return true;
				this.transportError = void 0;
				this.notify();
				try {
					return this.acceptRemote(await transport.action(action, initiator)) || await this.refreshRemote();
				} catch (error) {
					await this.refreshRemote(messageOf(error));
					return false;
				}
			}
			async initializeRemote() {
				if (this.remoteInitialization !== void 0) return await this.remoteInitialization;
				const initialization = this.doInitializeRemote();
				this.remoteInitialization = initialization;
				try {
					return await initialization;
				} finally {
					if (this.remoteInitialization === initialization) this.remoteInitialization = void 0;
				}
			}
			async doInitializeRemote() {
				const transport = this.deps.transport;
				if (transport === void 0) return true;
				try {
					this.acceptRemote(await transport.bootstrap(this.tasks));
					if (!this.remoteSubscribed) {
						this.remoteSubscribed = true;
						this.disposers.push(transport.subscribe((event) => {
							this.onRemoteEvent(event);
						}));
					}
					return true;
				} catch (error) {
					this.transportError = messageOf(error);
					this.notify();
					return false;
				}
			}
			/**
			* SSE frames carry revision/scheduler/power. When the revision matches the
			* one already applied, apply the frame's scheduler/power in place and skip
			* the full /state fetch; otherwise the 5 s heartbeat would re-clone and
			* re-serialize the whole ledger per tab even while nothing changes.
			*/
			onRemoteEvent(event) {
				const sameExtensions = event?.extensionsRevision === this.hostState?.extensionsRevision;
				if (event !== void 0 && this.hostState !== void 0 && event.revision === this.hostState.revision && sameExtensions && typeof event.scheduler === "object" && event.scheduler !== null && typeof event.power === "object" && event.power !== null) {
					this.hostState = {
						...this.hostState,
						revision: event.revision,
						scheduler: event.scheduler,
						power: event.power
					};
					this.notify();
					return;
				}
				this.refreshRemote();
			}
			/**
			* Deployment subtask depth limit the browser mirrors from the last Host
			* snapshot; the fallback is the deployment default for the legacy path (no
			* transport) and for the window before the first snapshot arrives.
			*/
			mirrorDepth() {
				return this.hostState?.maxSubtaskDepth ?? 1;
			}
			/**
			* Project a Host snapshot onto the browser's mirror. Every snapshot the
			* transport serves is a full document (bootstrap/state/action all answer
			* `TaskBoardHostService.snapshot()`), so the deployment constants the UI reads
			* — the session-default permission the confirmation banner compares against,
			* the subtask depth limit, the platform switches and the extensions a provider
			* published — are taken as published, carried over only where the snapshot
			* itself omits the key.
			*/
			mirrorOf(snapshot) {
				const sessionDefaultPermission = snapshot.sessionDefaultPermission ?? this.hostState?.sessionDefaultPermission;
				const maxSubtaskDepth = snapshot.maxSubtaskDepth ?? this.hostState?.maxSubtaskDepth;
				const cardDefaults = snapshot.cardDefaults;
				const extensions = snapshot.extensions;
				const extensionsRevision = snapshot.extensionsRevision;
				const attachmentLimits = snapshot.attachmentLimits ?? this.hostState?.attachmentLimits;
				return {
					revision: snapshot.revision,
					scheduler: snapshot.scheduler,
					power: snapshot.power,
					...extensionsRevision === void 0 ? {} : { extensionsRevision },
					...sessionDefaultPermission === void 0 ? {} : { sessionDefaultPermission },
					...maxSubtaskDepth === void 0 ? {} : { maxSubtaskDepth },
					...cardDefaults === void 0 ? {} : { cardDefaults },
					...extensions === void 0 ? {} : { extensions },
					...attachmentLimits === void 0 ? {} : { attachmentLimits }
				};
			}
			async refreshRemote(preserveError) {
				const transport = this.deps.transport;
				if (transport === void 0) return true;
				try {
					this.acceptRemote(await transport.state());
					if (preserveError !== void 0) {
						this.transportError = preserveError;
						this.notify();
					}
					return true;
				} catch (error) {
					this.transportError = preserveError ?? messageOf(error);
					this.notify();
					return false;
				}
			}
			acceptRemote(snapshot) {
				if (this.hostState?.scheduler.ledgerId === snapshot.scheduler.ledgerId && this.hostState !== void 0 && snapshot.revision < this.hostState.revision) return false;
				this.tasks = [...snapshot.tasks];
				this.hostState = this.mirrorOf(snapshot);
				this.transportError = void 0;
				if (this.selectedTaskId !== void 0 && !this.tasks.some((task) => task.id === this.selectedTaskId)) this.selectedTaskId = void 0;
				if (!this.archiveView && this.selectedTaskId !== void 0 && this.tasks.find((task) => task.id === this.selectedTaskId)?.archivedAt !== void 0) this.selectedTaskId = void 0;
				this.notify();
				return true;
			}
			notify() {
				for (const fn of [...this.listeners]) fn();
			}
		};
		//#endregion
		//#region src/client/board/model-options.ts
		/** A plain JSON object, or undefined for anything else (including arrays). */
		function record(value) {
			return typeof value === "object" && value !== null && !Array.isArray(value) ? value : void 0;
		}
		/** A non-empty string, or undefined. */
		function text(value) {
			return typeof value === "string" && value !== "" ? value : void 0;
		}
		/** The effort ids an adapter published for one model, in catalog order. */
		function effortIdsOf(reasoning) {
			const efforts = [];
			for (const entry of Array.isArray(reasoning.efforts) ? reasoning.efforts : []) {
				const id = text(record(entry)?.id);
				if (id !== void 0 && !efforts.includes(id)) efforts.push(id);
			}
			return efforts;
		}
		/**
		* What the catalog declares about one model's reasoning: a published
		* `reasoning` block is what "this route reasons" means, and a model published
		* without one is declared to have none. A model the reply never described at
		* all is a different state, expressed by the row carrying no capability.
		*/
		function reasoningOf(model) {
			const reasoning = record(model.reasoning);
			if (reasoning === void 0) return { supported: false };
			const efforts = effortIdsOf(reasoning);
			return {
				supported: true,
				...efforts.length === 0 ? {} : { efforts }
			};
		}
		/**
		* One picker row, or undefined when the entry carries no usable id.
		* @param withCapability - whether this reply declares reasoning metadata at
		* all; the flat discovery list does not, so its rows stay silent about it.
		*/
		function rowOf(model, provider, withCapability) {
			const id = text(model.id);
			if (id === void 0) return void 0;
			const reasoning = withCapability ? reasoningOf(model) : void 0;
			return {
				id: provider === void 0 ? id : `${provider}/${id}`,
				name: text(model.name) ?? id,
				...provider === void 0 ? {} : { provider },
				...reasoning === void 0 ? {} : { reasoning }
			};
		}
		/**
		* Normalize a `session/modelCatalog` reply into picker rows: one row per model
		* of every provider group, keyed by the qualified route an execution pins.
		* @param value - the raw catalog reply.
		* @returns the rows, empty when the reply is unreadable.
		*/
		function modelOptionsFromCatalog(value) {
			const options = [];
			const groups = record(value)?.groups;
			for (const entry of Array.isArray(groups) ? groups : []) {
				const group = record(entry);
				if (group === void 0) continue;
				const provider = text(group.id) ?? text(group.provider);
				for (const item of Array.isArray(group.models) ? group.models : []) {
					const model = record(item);
					if (model === void 0) continue;
					const row = rowOf(model, provider, true);
					if (row !== void 0) options.push(row);
				}
			}
			return options;
		}
		/**
		* Normalize the flat `llm/discoverModels` list into picker rows. That reply
		* names models only, so every row leaves the reasoning capability unknown.
		* @param value - the raw discovery list.
		* @returns the rows, empty when the list is unreadable.
		*/
		function modelOptionsFromDiscoveredModels(value) {
			const options = [];
			for (const item of Array.isArray(value) ? value : []) {
				const model = record(item);
				if (model === void 0) continue;
				const row = rowOf(model, void 0, false);
				if (row !== void 0) options.push(row);
			}
			return options;
		}
		/**
		* The display form of one model row: the model name first, then the provider
		* that publishes it, joined by " · ".
		*
		* Two providers publishing one model name are two different routes, so the
		* provider belongs in the label — otherwise the picker offers two identical
		* rows and the operator cannot tell which route a card would pin. A row
		* without a provider (the flat discovery fallback names models only) keeps
		* its bare name, and a row that carries no name of its own shows the model
		* part of its own qualified route, so the provider is never printed twice.
		* @param model - the roster row.
		* @returns the label every model picker row and every collapsed summary shows.
		*/
		function modelDisplayLabel(model) {
			const provider = model.provider === void 0 || model.provider === "" ? void 0 : model.provider;
			const name = model.name !== void 0 && model.name !== "" ? model.name : provider !== void 0 && model.id.startsWith(provider + "/") ? model.id.slice(provider.length + 1) : model.id;
			if (provider === void 0) return name;
			return name + " · " + provider;
		}
		/**
		* The picker rows of a model roster: the qualified `provider/model` route as
		* the value a pin stores, and the shared display form as the label, so two
		* providers offering one model name stay distinguishable.
		* @param models - the roster rows.
		* @returns the choice rows, in roster order.
		*/
		function modelChoiceRows(models) {
			return models.map((model) => ({
				value: model.id,
				label: modelDisplayLabel(model)
			}));
		}
		/**
		* The capability row the roster publishes for one model route.
		* @returns undefined when no model is pinned, or the roster does not describe
		* the pinned one — an unknown model is not the same as a model without
		* reasoning.
		*/
		function reasoningOfModel(models, modelId) {
			if (modelId === "") return void 0;
			return models.find((item) => item.id === modelId)?.reasoning;
		}
		/**
		* The effort ids the picker offers for a model, in catalog order.
		* @returns an empty list when the model is unpinned, unknown, declares no
		* reasoning, or publishes no selectable level.
		*/
		function reasoningEffortsFor(models, modelId) {
			const reasoning = reasoningOfModel(models, modelId);
			return reasoning?.supported === true ? [...reasoning.efforts ?? []] : [];
		}
		/** Whether the effort picker may be operated: a pinned model with declared, selectable levels. */
		function reasoningPickerEnabled(models, modelId) {
			return reasoningEffortsFor(models, modelId).length > 0;
		}
		/**
		* The effort to keep when the picked model changes. Only a model that declares
		* its levels can invalidate one: a model the roster cannot describe keeps the
		* stored value, because the roster has no grounds to call it invalid.
		* @param effort - the effort currently stored/selected ('' = follow the default).
		* @returns the effort to keep.
		*/
		function reconcileReasoningEffort(models, modelId, effort) {
			if (effort === "") return "";
			const reasoning = reasoningOfModel(models, modelId);
			if (reasoning === void 0) return modelId === "" ? "" : effort;
			return reasoning.efforts?.includes(effort) === true ? effort : "";
		}
		/**
		* The copy explaining why the picker is in its current state. One lookup for
		* both editors, so the create dialog and the detail page never drift apart.
		*/
		function reasoningHintKey(models, modelId) {
			if (modelId === "") return "exec.reasoning.hint.pickModel";
			if (reasoningOfModel(models, modelId) === void 0) return "exec.reasoning.hint.unknownModel";
			return reasoningPickerEnabled(models, modelId) ? "exec.reasoning.hint.inherit" : "exec.reasoning.hint.noEfforts";
		}
		//#endregion
		//#region src/client/board/preset-roster.ts
		/**
		* Read the agent-preset roster of one deployment. The caller passes the
		* namespace resolved inside its scoped inject, so a host that serves no such
		* namespace never reaches here; a host that serves it answers `ok: false`
		* instead, which leaves the caller's options untouched.
		* @param remote - the `remote.agentPresets` namespace.
		* @returns the roster, or a failed read the caller ignores.
		*/
		async function readPresetRoster(remote) {
			const response = await remote.list();
			if (!response.ok) return {
				ok: false,
				presets: []
			};
			return {
				ok: true,
				presets: response.value.presets
			};
		}
		/**
		* Normalize one roster into the picker rows the UI consumes. A preset that
		* cannot compose a session keeps its `broken` reason: the pickers show it and
		* disable it, so a missing preset never looks like a missing roster.
		* @param presets - the roster rows.
		* @returns the picker options.
		*/
		function presetOptionsFromRoster(presets) {
			return presets.map((preset) => ({
				id: preset.id,
				name: preset.name,
				description: preset.description,
				broken: preset.broken,
				isDefault: preset.isDefault
			}));
		}
		//#endregion
		//#region src/client/main-session.ts
		/**
		* Resolve the Session the main view currently shows.
		*
		* Reads the catalog's rows rather than a per-id retain-info source: ownership
		* counts ride the list snapshot, so this neither allocates observers nor opens
		* history, and a subscription to the list still fires when the selection moves.
		* @param byId - the session catalog's rows (`SessionListState.byId`), when available.
		* @returns the main-view session id, or undefined when the main view shows none.
		*/
		function mainViewSessionId(byId) {
			if (byId === void 0 || byId === null) return void 0;
			for (const row of Object.values(byId)) if (row !== void 0 && (row.retainedBy?.mainView ?? 0) > 0) return row.id;
		}
		//#endregion
		//#region src/core/execution-summary.ts
		/**
		* What one execution left behind: the text of its last assistant message,
		* recorded on the execution record next to the verdict it belongs to.
		*
		* A settled execution used to carry only a verdict, so a parent card could see
		* that a subtask succeeded without ever seeing what it produced, and had to
		* guess or redo the work. The card's own content cannot answer that: card
		* content is the plan and freezes at the first execution
		* (`canEditTaskContent`), so the closing words of a run are recorded on the
		* execution record instead.
		*
		* Pure (no cordis, no runtime imports) so the settlement path is unit-testable
		* without a session, and so a text-less run degrades to "no field" rather than
		* to an empty string.
		*/
		/**
		* Bound one summary, keeping its tail: the closing paragraphs carry the
		* conclusion a reader is after, and the omitted opening is announced instead of
		* silently dropped. Mirrors the evidence reader's tail bound.
		*/
		function truncateExecutionSummary(text, limit = EXECUTION_SUMMARY_LIMIT) {
			if (text.length <= limit) return text;
			const notice = "[truncated " + String(text.length - limit) + " chars] ";
			return notice.length >= limit ? text.slice(-limit) : notice + text.slice(-(limit - notice.length));
		}
		/**
		* Repair one persisted or reported summary.
		*
		* A summary is informational, so an unreadable one is dropped on its own rather
		* than costing the execution (or the task row) it hangs on. A hand-edited
		* overlong text is bounded on the way in, so no reader ever holds more than the
		* limit.
		*/
		function normalizeExecutionSummary(value) {
			if (typeof value !== "object" || value === null) return void 0;
			const row = value;
			if (typeof row.text !== "string") return void 0;
			if (row.seq !== void 0 && (typeof row.seq !== "number" || !Number.isFinite(row.seq))) return void 0;
			const text = row.text.trim();
			if (text === "") return void 0;
			return {
				text: truncateExecutionSummary(text),
				...row.seq === void 0 ? {} : { seq: row.seq }
			};
		}
		/** Marker replacing every sensitive match. */
		const REDACTED_MARKER = "[REDACTED]";
		const BEGIN = "<<<FREEZE";
		const END = ">>>FREEZE";
		const SECTION_KEYS = /* @__PURE__ */ new Map([
			["Goal:", "goal"],
			["Progress:", "progress"],
			["Next:", "next"]
		]);
		const SECTION_ORDER = [
			"goal",
			"progress",
			"next"
		];
		const SECTION_NAMES = {
			goal: "Goal",
			progress: "Progress",
			next: "Next"
		};
		/**
		* Sensitive patterns, each matched globally over every field body:
		* PEM private key blocks (whole block collapses to one marker), Bearer
		* credentials, OpenAI sk-, `ghp_`-shaped provider tokens, GitLab glpat-,
		* Slack xox* tokens, and AWS access key ids.
		*/
		const SENSITIVE_PATTERNS = [
			/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
			/Bearer\s+[A-Za-z0-9._~+/=:-]{8,}/gi,
			/sk-[A-Za-z0-9_-]{8,}/g,
			/ghp_[A-Za-z0-9]{20,}/g,
			/glpat-[A-Za-z0-9_-]{15,}/g,
			/xox[bpars]-[A-Za-z0-9-]{10,}/g,
			/AKIA[0-9A-Z]{16}/g
		];
		function fail(code, message) {
			return {
				ok: false,
				error: {
					code,
					message
				}
			};
		}
		function utf8Bytes(text) {
			return new TextEncoder().encode(text).length;
		}
		/** Redact sensitive patterns to the marker; reports whether any hit occurred. */
		function redactSensitive(text) {
			let out = text;
			let redacted = false;
			for (const pattern of SENSITIVE_PATTERNS) {
				if (pattern.test(out)) {
					redacted = true;
					out = out.replace(pattern, REDACTED_MARKER);
				}
				pattern.lastIndex = 0;
			}
			return {
				text: out,
				redacted
			};
		}
		/**
		* True when any line of the text starts with "/" (a DSH command line).
		* Leading horizontal whitespace before the slash counts too: a frozen
		* body line like `  /kill` is still a command, not prose.
		*/
		function hasSlashCommandLines(text) {
			return text.split(/\r?\n/).some((line) => /^[ \t]+\//.test(line) || line.startsWith("/"));
		}
		/**
		* Sanitize a structured freeze snapshot (the create/update action payload):
		* shape check, slash-command taint rejection, sensitive redaction, and the
		* per-field byte cap - the same gate parseFreezeRequest applies to
		* free-text freeze requests, exposed for the action data plane (issue #4).
		* @param value - the freeze object carried by an action or read back from disk.
		* @param extraKeys - keys allowed alongside goal/progress/next (e.g. the
		*   protocol redacted flag, the ledger frozenAt stamp) and preserved verbatim
		*   when present; their validation stays with the caller.
		*/
		function sanitizeFreezeSnapshot(value, extraKeys = []) {
			const bad = (code, message) => ({
				ok: false,
				error: {
					code,
					message
				}
			});
			if (typeof value !== "object" || value === null || Array.isArray(value)) return bad("invalid-freeze", "Freeze snapshot must be a goal/progress/next string object");
			const record = value;
			const allowed = /* @__PURE__ */ new Set([
				"goal",
				"progress",
				"next",
				...extraKeys
			]);
			if (!Object.keys(record).every((key) => allowed.has(key))) return bad("invalid-freeze", "Freeze snapshot contains unknown fields");
			for (const key of SECTION_ORDER) if (typeof record[key] !== "string") return bad("invalid-freeze", "Freeze snapshot field " + SECTION_NAMES[key] + " must be a string");
			for (const key of SECTION_ORDER) if (hasSlashCommandLines(record[key])) return bad("dsh-command-line", "The freeze text's " + SECTION_NAMES[key] + " contains a command line starting with /; the whole request is rejected");
			let redacted = false;
			const snapshot = {
				goal: "",
				progress: "",
				next: ""
			};
			for (const key of SECTION_ORDER) {
				const result = redactSensitive(record[key]);
				snapshot[key] = result.text;
				redacted = redacted || result.redacted;
			}
			for (const key of SECTION_ORDER) if (utf8Bytes(snapshot[key]) > 8192) return bad("field-too-large", "Freeze snapshot field " + SECTION_NAMES[key] + " exceeds the 8 KiB limit");
			const extras = {};
			for (const key of extraKeys) if (key in record) extras[key] = record[key];
			return {
				ok: true,
				snapshot: {
					goal: snapshot.goal,
					progress: snapshot.progress,
					next: snapshot.next
				},
				redacted,
				extras
			};
		}
		/**
		* Parse the freeze-request format: a <<<FREEZE ... >>>FREEZE block whose body
		* is 目标: / 进度: / 下一步: section headers, each followed by body lines.
		* The gate applies before returning: slash-command taint rejects the whole
		* request, sensitive patterns are redacted to markers, and each field is
		* capped at FREEZE_FIELD_BYTE_LIMIT UTF-8 bytes.
		*/
		function parseFreezeRequest(input) {
			const beginIndex = input.indexOf(BEGIN);
			if (beginIndex === -1) return fail("missing-block", "Freeze request block not found (<<<FREEZE ... >>>FREEZE required)");
			const bodyStart = beginIndex + 9;
			const endIndex = input.indexOf(END, bodyStart);
			if (endIndex === -1) return fail("unterminated-block", "Freeze request block not closed (>>>FREEZE missing)");
			const block = input.slice(bodyStart, endIndex);
			const raw = /* @__PURE__ */ new Map();
			let current;
			for (const line of block.split(/\r?\n/)) {
				const key = SECTION_KEYS.get(line);
				if (key !== void 0) {
					if (raw.has(key)) return fail("duplicate-section", `Duplicate section title: ${SECTION_NAMES[key]}`);
					raw.set(key, []);
					current = key;
				} else if (current !== void 0) raw.get(current).push(line);
			}
			const snapshot = {
				goal: "",
				progress: "",
				next: ""
			};
			for (const key of SECTION_ORDER) {
				if (!raw.has(key)) return fail("missing-section", `Freeze request is missing section: ${SECTION_NAMES[key]}`);
				const lines = raw.get(key);
				while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();
				snapshot[key] = lines.join("\n");
			}
			for (const key of SECTION_ORDER) if (hasSlashCommandLines(snapshot[key])) return fail("dsh-command-line", `The freeze text's ${SECTION_NAMES[key]} contains a command line starting with /; the whole request is rejected`);
			let redacted = false;
			for (const key of SECTION_ORDER) {
				const result = redactSensitive(snapshot[key]);
				snapshot[key] = result.text;
				redacted = redacted || result.redacted;
			}
			for (const key of SECTION_ORDER) if (utf8Bytes(snapshot[key]) > 8192) return fail("field-too-large", `Freeze snapshot field ${SECTION_NAMES[key]} exceeds the 8 KiB limit`);
			return {
				ok: true,
				snapshot: {
					goal: snapshot.goal,
					progress: snapshot.progress,
					next: snapshot.next
				},
				warnings: redacted ? ["redacted"] : []
			};
		}
		/**
		* Fail-safe baseline for the confirmation gate: what it falls back to when the
		* deployment pins no baseline of its own and the Host's default permission
		* preset cannot be read. Every elevation above it stays gated.
		*/
		const DEFAULT_SESSION_PERMISSION = "read-only";
		/** Permission elevation rank (higher = more authority). */
		const PERMISSION_RANK = /* @__PURE__ */ new Map([
			["read-only", 0],
			["workspace-write", 1],
			["danger-full-access", 2]
		]);
		function byteLength(value) {
			return new TextEncoder().encode(value).length;
		}
		/**
		* Gate a handover bundle from the wire or disk: exact keys, string targets
		* under the byte cap, a known permission, and a bounded string reference
		* list. Returns the sanitized bundle, or undefined when rejected.
		*/
		function sanitizeHandover(value) {
			if (typeof value !== "object" || value === null || Array.isArray(value)) return void 0;
			const bundle = value;
			if (!Object.keys(bundle).every((key) => [
				"workspaceId",
				"mode",
				"permission",
				"references"
			].includes(key))) return void 0;
			if (!Array.isArray(bundle.references)) return void 0;
			if (bundle.references.length > 32) return void 0;
			let total = 0;
			for (const reference of bundle.references) {
				if (typeof reference !== "string" || reference === "") return void 0;
				const size = byteLength(reference);
				if (size > 512) return void 0;
				total += size;
				if (total > 8192) return void 0;
			}
			for (const key of ["workspaceId", "mode"]) {
				const target = bundle[key];
				if (target !== void 0 && (typeof target !== "string" || byteLength(target) > 256)) return void 0;
			}
			if (bundle.permission !== void 0 && !isTaskPermission(bundle.permission)) return void 0;
			const workspaceId = bundle.workspaceId;
			const mode = bundle.mode;
			return {
				...typeof workspaceId === "string" ? { workspaceId } : {},
				...typeof mode === "string" ? { mode } : {},
				...bundle.permission === void 0 ? {} : { permission: bundle.permission },
				references: [...bundle.references]
			};
		}
		/** The permission an execution session would actually run under. */
		function effectivePermission(task) {
			return task.handover?.permission ?? task.permission;
		}
		/** Whether a binding's permission is elevated above the session default. */
		function exceedsSessionDefault(permission, sessionDefault) {
			if (permission === void 0) return false;
			return (PERMISSION_RANK.get(permission) ?? -1) > (PERMISSION_RANK.get(sessionDefault) ?? -1);
		}
		/**
		* The confirmation-gate predicate: an elevated permission without a human
		* confirmation stamp. Manual run/rerun and cron must refuse such a card.
		*/
		function requiresPermissionConfirmation(task, sessionDefault = DEFAULT_SESSION_PERMISSION) {
			return exceedsSessionDefault(effectivePermission(task), sessionDefault) && task.permissionConfirmedAt === void 0;
		}
		//#endregion
		//#region src/core/store.ts
		/**
		* Legacy v1 browser persistence and the store seam used by pure client tests.
		*
		* Production v2 state is Host-authoritative. This backend is retained only to
		* read `dsh.taskBoard.v1` for one-time import; the old value is never removed,
		* so it remains a read-only rollback copy after migration.
		*
		* The seam keeps the backend swappable (e.g. an IndexedDB or a host-file
		* channel later); tests run against the in-memory backend and a jsdom
		* localStorage backend.
		*/
		/** Storage key for the task ledger document. */
		const DEFAULT_STORAGE_KEY = "dsh.taskBoard.v1";
		/**
		* Structural row check with the status left unvalidated (see {@link parseLedger}).
		* The `schedule` field is deliberately NOT checked here: a malformed schedule
		* never drops the task row — {@link normalizeSchedule} repairs or drops the
		* schedule alone.
		*/
		function isTaskRecordShape(value) {
			if (typeof value !== "object" || value === null) return false;
			const record = value;
			if (typeof record.id !== "string" || record.id === "") return false;
			if (typeof record.title !== "string") return false;
			if (typeof record.description !== "string") return false;
			if (typeof record.prompt !== "string") return false;
			if (typeof record.createdAt !== "number") return false;
			if (typeof record.updatedAt !== "number") return false;
			if (record.parentId !== void 0 && typeof record.parentId !== "string") return false;
			if (record.workspaceId !== void 0 && typeof record.workspaceId !== "string") return false;
			if (record.mode !== void 0 && typeof record.mode !== "string") return false;
			if (record.reasoningEffort !== void 0 && typeof record.reasoningEffort !== "string") return false;
			if (record.permission !== void 0 && typeof record.permission !== "string") return false;
			if (record.integrations !== void 0 && (typeof record.integrations !== "object" || record.integrations === null || Array.isArray(record.integrations))) return false;
			if (record.hidden !== void 0 && typeof record.hidden !== "boolean") return false;
			if (record.attachments !== void 0 && !Array.isArray(record.attachments)) return false;
			if (record.reuseSession !== void 0 && typeof record.reuseSession !== "boolean") return false;
			if (!Array.isArray(record.executions)) return false;
			for (const execution of record.executions) {
				if (typeof execution !== "object" || execution === null) return false;
				const entry = execution;
				if (typeof entry.id !== "string") return false;
				if (entry.sessionId !== void 0 && typeof entry.sessionId !== "string") return false;
				if (typeof entry.startedAt !== "number") return false;
				if (entry.endedAt !== void 0 && typeof entry.endedAt !== "number") return false;
				if (entry.result !== void 0 && entry.result !== "succeeded" && entry.result !== "failed" && entry.result !== "cancelled") return false;
				if (entry.error !== void 0 && typeof entry.error !== "string") return false;
				if (entry.initiatedBy !== void 0 && typeof entry.initiatedBy !== "string") return false;
				if (entry.frozenBy !== void 0 && typeof entry.frozenBy !== "string") return false;
				if (entry.frozenAt !== void 0 && typeof entry.frozenAt !== "number") return false;
				if (entry.promptSnapshot !== void 0 && typeof entry.promptSnapshot !== "string") return false;
				if (entry.titleSnapshot !== void 0 && typeof entry.titleSnapshot !== "string") return false;
				if (entry.external !== void 0 && typeof entry.external !== "boolean") return false;
			}
			return true;
		}
		/**
		* Drop the fields of retired features from one loaded row.
		*
		* A ledger written by an older build may still carry them: `goalRun` and
		* `skipVerification` on a card, and the acceptance block on an execution. They
		* are removed field by field rather than rejected — an old row always loads,
		* every other field is untouched, and the next commit persists the row without
		* them, so a removed option never survives a load and no new value is ever
		* written for it.
		* @param value - the parsed row (a card or one execution record).
		* @returns a copy without the retired fields.
		*/
		function withoutRetiredFields(value) {
			const kept = { ...value };
			delete kept.goalRun;
			delete kept.skipVerification;
			delete kept.verification;
			return kept;
		}
		/** Normalize an unknown persisted status back into the closed status union. */
		function normalizeStatus(status) {
			return isTaskStatus(status) ? status : "todo";
		}
		/** A persisted ms timestamp, kept only when it is a usable finite number. */
		function optionalInstant(value) {
			return typeof value === "number" && Number.isFinite(value) ? value : void 0;
		}
		/** A persisted positive-integer run cap, or undefined for unlimited/repair. */
		function optionalRunCap(value) {
			return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : void 0;
		}
		/** A persisted stop reason, kept only when it names a reason this build knows. */
		function optionalStopReason(value) {
			return typeof value === "string" && SCHEDULE_STOP_REASONS.includes(value) ? value : void 0;
		}
		/**
		* Repair a persisted schedule rule. Both modes are repaired field by field and
		* a rule that carries no usable plan is dropped (the task row survives):
		* a recurring rule without a well-formed 5-field cron, or a one-shot without a
		* finite planned instant. A rule written before `mode` existed is a cron rule.
		*/
		function normalizeSchedule(schedule) {
			if (typeof schedule !== "object" || schedule === null) return void 0;
			const rule = schedule;
			const timeZone = typeof rule.timeZone === "string" && isValidTimeZone(rule.timeZone) ? rule.timeZone : void 0;
			const runCountValue = rule.runCount;
			const runCount = typeof runCountValue === "number" && Number.isInteger(runCountValue) && runCountValue >= 0 ? runCountValue : 0;
			const endedAt = optionalInstant(rule.endedAt);
			const endedReason = optionalStopReason(rule.endedReason);
			const skippedAt = optionalInstant(rule.skippedAt);
			const skippedReason = optionalStopReason(rule.skippedReason);
			const common = {
				enabled: rule.enabled === true,
				...timeZone === void 0 ? {} : { timeZone },
				nextRunAt: optionalInstant(rule.nextRunAt),
				lastTriggeredAt: optionalInstant(rule.lastTriggeredAt),
				runCount,
				...endedAt === void 0 ? {} : { endedAt },
				...endedReason === void 0 ? {} : { endedReason },
				...skippedAt === void 0 ? {} : { skippedAt },
				...skippedReason === void 0 ? {} : { skippedReason }
			};
			if (rule.mode === "once") {
				const at = optionalInstant(rule.at);
				if (at === void 0) return void 0;
				return {
					...common,
					mode: "once",
					at
				};
			}
			if (typeof rule.cron !== "string") return void 0;
			if (rule.cron.trim() === "" || !isValidCron(rule.cron)) return void 0;
			const maxRuns = optionalRunCap(rule.maxRuns);
			return {
				...common,
				mode: "cron",
				cron: rule.cron,
				...maxRuns === void 0 ? {} : { maxRuns }
			};
		}
		/**
		* Repair a persisted freeze snapshot: shape + gate re-check (slash taint,
		* redaction idempotence, byte cap); a malformed or tainted snapshot is
		* dropped (undefined) rather than dropping the whole task row, mirroring
		* the schedule repair policy.
		*/
		function normalizeFreeze(value) {
			const result = sanitizeFreezeSnapshot(value, [
				"frozenAt",
				"redacted",
				"frozenBy"
			]);
			if (!result.ok) return void 0;
			const frozenAt = result.extras.frozenAt;
			if (typeof frozenAt !== "number" || !Number.isFinite(frozenAt)) return void 0;
			if (result.extras.redacted !== void 0 && result.extras.redacted !== true) return void 0;
			const frozenBy = result.extras.frozenBy;
			if (frozenBy !== void 0 && (typeof frozenBy !== "string" || frozenBy === "")) return void 0;
			return {
				goal: result.snapshot.goal,
				progress: result.snapshot.progress,
				next: result.snapshot.next,
				frozenAt,
				...result.redacted || result.extras.redacted === true ? { redacted: true } : {},
				...frozenBy === void 0 ? {} : { frozenBy }
			};
		}
		/**
		* Repair a persisted handover bundle: shape re-check through the same gate
		* as the wire path; a malformed bundle is dropped rather than dropping the
		* task row (mirroring the schedule/freeze repair policy).
		*/
		function normalizeHandover(value) {
			if (typeof value !== "object" || value === null) return void 0;
			const { bundledAt, ...rest } = value;
			const bundle = sanitizeHandover(rest);
			if (bundle === void 0) return void 0;
			if (typeof bundledAt !== "number" || !Number.isFinite(bundledAt)) return void 0;
			return {
				...bundle,
				bundledAt
			};
		}
		/** Parse + validate a persisted ledger document; invalid rows are dropped. */
		function parseLedger(raw) {
			if (raw === null) return [];
			let parsed;
			try {
				parsed = JSON.parse(raw);
			} catch (error) {
				console.error("[dsh-task-board] persisted task ledger is not valid JSON; starting empty", error);
				return [];
			}
			if (!Array.isArray(parsed)) {
				console.error("[dsh-task-board] persisted task ledger is not an array; starting empty");
				return [];
			}
			const tasks = [];
			for (const row of parsed) {
				if (!isTaskRecordShape(row)) {
					console.warn("[dsh-task-board] dropping invalid task row from persisted ledger", row);
					continue;
				}
				const task = withoutRetiredFields({
					...row,
					status: normalizeStatus(row.status)
				});
				task.schedule = normalizeSchedule(row.schedule);
				task.parentId = normalizeTargetId(row.parentId);
				task.executions = task.executions.map((execution) => ({
					...withoutRetiredFields(execution),
					runGroupId: normalizeTargetId(execution.runGroupId),
					ownResult: isExecutionOutcome(execution.ownResult) ? execution.ownResult : void 0,
					ownError: typeof execution.ownError === "string" ? execution.ownError : void 0,
					summary: normalizeExecutionSummary(execution.summary),
					rework: normalizeExecutionRework(execution.rework),
					external: execution.external === true ? true : void 0,
					errorCode: typeof execution.errorCode === "string" && execution.errorCode !== "" ? execution.errorCode : void 0,
					retryHint: typeof execution.retryHint === "string" && execution.retryHint !== "" ? execution.retryHint : void 0
				}));
				task.workspaceId = normalizeTargetId(row.workspaceId);
				task.mode = normalizeTargetId(row.mode);
				task.reasoningEffort = normalizeTargetId(row.reasoningEffort);
				task.archivedAt = typeof row.archivedAt === "number" && Number.isFinite(row.archivedAt) ? row.archivedAt : void 0;
				task.permission = isTaskPermission(row.permission) ? row.permission : void 0;
				task.reuseSession = row.reuseSession === true ? true : void 0;
				task.freeze = normalizeFreeze(row.freeze);
				task.handover = normalizeHandover(row.handover);
				task.tags = normalizeTags(row.tags);
				task.permissionConfirmedAt = typeof row.permissionConfirmedAt === "number" && Number.isFinite(row.permissionConfirmedAt) ? row.permissionConfirmedAt : void 0;
				task.integrations = normalizeTaskIntegrations(row.integrations);
				task.attachments = normalizeAttachments(row.attachments);
				task.hidden = row.hidden === true ? true : void 0;
				tasks.push(task);
			}
			return tasks;
		}
		/** localStorage-backed store (the browser backend). */
		var LocalStorageTaskStore = class {
			key;
			storage;
			events;
			/**
			* @param key - storage key for the ledger document.
			* @param storage - storage backend (defaults to the global localStorage; tests inject fakes).
			* @param events - storage-event target for cross-tab notifications (defaults
			*   to the browser global; undefined in non-browser runtimes, where the
			*   subscription becomes a no-op).
			*/
			constructor(key = DEFAULT_STORAGE_KEY, storage = globalThis.localStorage, events = typeof globalThis.addEventListener === "function" ? globalThis : void 0) {
				this.key = key;
				this.storage = storage;
				this.events = events;
			}
			load() {
				if (this.storage === void 0) return [];
				try {
					return parseLedger(this.storage.getItem(this.key));
				} catch (error) {
					console.error("[dsh-task-board] task ledger read failed; starting empty", error);
					return [];
				}
			}
			save(tasks) {
				if (this.storage === void 0) return;
				try {
					this.storage.setItem(this.key, JSON.stringify(tasks));
				} catch (error) {
					console.error("[dsh-task-board] task ledger write failed (persistence skipped)", error);
				}
			}
			clear() {
				if (this.storage === void 0) return;
				try {
					this.storage.removeItem(this.key);
				} catch (error) {
					console.error("[dsh-task-board] task ledger clear failed", error);
				}
			}
			/**
			* Cross-tab change subscription (see {@link TaskStore.subscribeExternal}).
			* The browser fires the storage event in every OTHER tab of the same origin
			* when one tab writes; a null key means the whole storage was cleared. Both
			* cases reload the ledger here; unrelated keys are ignored.
			*/
			subscribeExternal(listener) {
				if (this.events === void 0) return () => {};
				const onStorage = (event) => {
					if (event.key !== null && event.key !== this.key) return;
					listener();
				};
				this.events.addEventListener("storage", onStorage);
				return () => {
					this.events?.removeEventListener("storage", onStorage);
				};
			}
		};
		//#endregion
		//#region src/client/apply-guard.ts
		/** Claims the plugin apply slot. Returns true when this call won the slot. */
		function claimTaskboardApply() {
			if (globalThis.__dshTaskboardApplied === true) return false;
			globalThis.__dshTaskboardApplied = true;
			return true;
		}
		/**
		* Releases the claim. Called from the client fiber cleanup so that a
		* hot-reloaded bundle (the loader unloads the old plugin fiber and invokes
		* the rebuilt one in the same page) can claim again instead of being
		* silently dropped.
		*/
		function releaseTaskboardApply() {
			globalThis.__dshTaskboardApplied = void 0;
		}
		//#endregion
		//#region src/client/locales.ts
		/**
		* Task-board copy: zh-first dictionaries with an English fallback, selected
		* by the document language. Kept dependency-free (no dsh locale service) so
		* the DOM-injected entry row and the standalone board tree share one tiny
		* lookup.
		*/
		/** zh dictionary (key-set source of truth). */
		const zh = {
			"entry.label": "Task Board",
			"board.title": "Task Board",
			"board.close": "Back to chat",
			"board.new": "New Task",
			"board.search": "Filter tasks…",
			"board.empty": "No tasks in this column",
			"board.filterAll": "All",
			"board.archive": "Archived",
			"board.archiveView": "Archived ({count})",
			"board.backToBoard": "Back to board",
			"archive.empty": "No archived tasks",
			"board.status": "Status",
			"board.status.backlog": "Backlog",
			"board.status.todo": "To Do",
			"board.status.running": "In Progress",
			"board.status.done": "Done",
			"board.status.failed": "Failed",
			"board.runs": "runs",
			"board.pending": "Submitting",
			"board.created": "Created",
			"board.hostError": "Host action failed: {error}",
			"board.hostError.notMounted": "The task board Host API is not mounted: the Host did not load this plugin (not installed, disabled, or its row failed to start). Restart the DSH service and try again",
			"board.hostError.ledgerLocked": "Another DSH process (pid {pid}) holds the task board ledger, so this instance registered no Host API: close that DSH instance, or wait for it to exit and retry. Restarting this instance cannot help (reason: {detail})",
			"board.hostError.degraded": "The task board row degraded during start, so its Host API was not registered: {detail}",
			"board.hostError.unauthorized": "This session is no longer signed in; reload the page and try again",
			"board.hostError.forbidden": "The request did not pass the same-origin fence: the desktop shell or reverse proxy may not have forwarded browser credentials",
			"board.hostError.locked": "The task board ledger is locked: {detail}",
			"board.hostError.timeout": "The Host did not answer within {seconds}s; try again shortly",
			"board.hostError.unreachable": "Cannot reach the local DSH service; make sure it is still running",
			"board.hostError.unexpected": "The Host returned an unrecognized response (HTTP {status})",
			"board.project": "Projects",
			"board.projectAll": "All projects",
			"board.projectNew": "New project…",
			"board.projectNewPath": "Project directory (absolute path on the Host)",
			"board.projectNewPathPlaceholder": "e.g. C:\\work\\my-project or /home/me/project",
			"board.projectCreate": "Create project",
			"board.projectCreateFailed": "Could not create the project: {error}",
			"new.aiParse": "AI Parse",
			"new.aiParseHint": "Paste text copied from somewhere else and let a model turn it into a title, description, and run prompt; the result only fills the form below, so you can edit it before creating the task.",
			"new.aiParsePlaceholder": "Paste the content to turn into a task…",
			"new.aiParseModel": "Model used for parsing",
			"new.aiParseRun": "Parse and fill",
			"new.aiParseCancel": "Cancel parsing",
			"new.aiParseEmpty": "Paste something to parse first",
			"new.aiParseNoModel": "This deployment has no model available; configure a model provider in DSH or pick another model",
			"new.aiParseUnavailable": "The Host has no parse endpoint; restart the DSH service and try again",
			"new.aiParseTimeout": "The model did not answer within {seconds}s; try again or pick a faster model",
			"new.aiParseFailed": "Parsing failed: {error}",
			"board.retryHost": "Retry Host connection",
			"board.hostMeta": "Host time zone {timeZone} · revision {revision}",
			"new.section.parse": "AI Parse",
			"new.section.content": "Task Content",
			"new.section.labels": "Tags",
			"new.section.attachments": "Attachments",
			"new.section.execution": "Execution Settings",
			"new.section.run": "Run Mode",
			"new.section.handover": "Handover",
			"new.section.schedule": "Scheduled Runs",
			"new.summary.none": "Not set",
			"new.summary.labelCount": "{count} tags",
			"new.summary.attachmentCount": "{count} attachments",
			"new.summary.filled": "Filled",
			"new.summary.scheduleOff": "Off",
			"new.title": "Title",
			"new.titlePlaceholder": "What should be done, in one line",
			"new.description": "Description",
			"new.descriptionPlaceholder": "Background, scope, acceptance criteria (optional)",
			"new.prompt": "Run Prompt",
			"new.promptPlaceholder": "The full instruction sent to the agent (title is used when blank)",
			"new.submit": "Create",
			"new.createAndRun": "Create and run",
			"new.cancel": "Cancel",
			"new.required": "Title is required",
			"new.freeze": "Frozen snapshot (optional)",
			"new.freezePlaceholder": "Paste a <<<FREEZE ... >>>FREEZE block from a session; it parses into goal/progress/next (optional)",
			"detail.freeze": "Frozen snapshot",
			"detail.freeze.goal": "Goal",
			"detail.freeze.progress": "Progress",
			"detail.freeze.next": "Next",
			"detail.freeze.frozenAt": "Frozen at {time}",
			"detail.freeze.frozenBy": "Source session {session}",
			"detail.freeze.redacted": "Sensitive patterns were detected in the frozen text and replaced with [REDACTED]; review manually before resuming.",
			"card.frozen": "frozen",
			"new.handover": "Handover references (optional)",
			"new.handoverPlaceholder": "One doc/script reference per line; when filled, the pinned triplet picked above (workspace/mode/permission) is attached to the card as a handover bundle",
			"detail.handover": "Handover bundle",
			"detail.handover.bundledAt": "Bundled at {time}",
			"detail.handover.references": "References",
			"new.tags": "Tags (optional)",
			"new.tagsHint": "Tags drive the card badges and the board filter; a row with an execution hint is injected ahead of the prompt on every run, an empty one is display-only.",
			"new.tagName": "Tag name",
			"new.tagNamePlaceholder": "e.g. Work",
			"new.tagPrompt": "Execution hint (optional)",
			"new.tagPromptPlaceholder": "e.g. Archive artefacts under 02-work/",
			"new.tagAdd": "Add tag",
			"new.tagRemove": "Remove tag {name}",
			"new.attachments": "Attachments",
			"new.attachmentsHint": "Drag, paste, or pick files; they are uploaded when the card is saved. Images travel with the execution, plain files reach the session as read-only paths.",
			"new.attachments.drop": "Drop files here, or paste them",
			"new.attachments.pick": "Choose file",
			"new.attachments.remove": "Remove attachment {name}",
			"new.attachments.limitCount": "A card carries at most {count} attachments",
			"new.attachments.limitImages": "This deployment admits at most {count} images per message",
			"new.attachments.limitImageBytes": "The images exceed the deployment limit of {size}",
			"new.attachments.limitSize": "{name} exceeds the per-attachment limit of {size}",
			"new.attachments.limitTotal": "The attachments exceed the total limit of {size}",
			"new.attachments.unavailable": "This deployment serves no attachment storage, so nothing can be uploaded",
			"new.attachments.uploading": "uploading",
			"detail.attachments": "Attachments",
			"detail.attachments.removeHint": "Removing an attachment drops the reference on the card; the stored file itself is not physically deleted.",
			"board.tagFilter": "Filter by tag",
			"board.tagFilterClear": "Clear tag filter",
			"board.tagEmpty": "No task carries all of these tags",
			"board.tagManage": "Manage labels",
			"tags.title": "Label manager",
			"tags.hint": "Labels feed the board filter and the card badges. Renaming writes to every card (merging into a label that already exists), and deleting removes the label from every task including archived ones; the tasks themselves are untouched.",
			"tags.empty": "No labels are in use.",
			"tags.usage": "{count} tasks",
			"tags.rename": "Rename",
			"tags.renameLabel": "Rename the label {name}",
			"tags.delete": "Deleted",
			"tags.deleteTitle": "Delete label",
			"tags.deleteConfirm": "Remove the label \"{name}\" from {count} task(s)? Its execution hint is removed with it; the tasks themselves are unaffected.",
			"tags.deleteOk": "Deleted",
			"tags.save": "Save",
			"tags.mergeHint": "Merges into the existing label \"{name}\"",
			"tags.renameFailed": "The rename was not accepted.",
			"tags.deleteFailed": "The deletion was not accepted.",
			"tags.cleanupHint": "Labels carried by fewer tasks than the threshold, where every one of those tasks is done or failed, are cleared in one pass. Deletion cannot be undone; the tasks themselves are unaffected.",
			"tags.help": "Label manager help",
			"tags.cleanupThreshold": "Fewer than",
			"tags.cleanup": "Clear",
			"tags.cleanupEmpty": "No label matches.",
			"tags.cleanupTitle": "Clear labels",
			"tags.cleanupConfirm": "Clear {count} label(s): {names} (the number in brackets is how many tasks carry that label). Their execution hints are removed with them; deletion cannot be undone, and the tasks themselves are unaffected.",
			"tags.cleanupOk": "Clear",
			"tags.cleanupFailed": "{count} label(s) were not cleared.",
			"tags.done": "completed",
			"detail.permissionPending": "Permission pending confirmation: this card's effective permission ({permission}) is above the session default; manual runs and cron are refused until a human confirms.",
			"detail.permissionConfirm": "Confirm permission binding",
			"detail.permissionConfirmed": "Permission confirmed · {time}",
			"detail.title": "Task Detail",
			"detail.edit": "edit",
			"detail.editTags": "Edit tags",
			"detail.duplicate": "Duplicate Task",
			"detail.duplicateAndEdit": "Edit as New Copy",
			"detail.more": "More actions",
			"detail.moveTo": "Move to…",
			"detail.close": "Close",
			"edit.title": "Edit Task",
			"edit.save": "Save",
			"edit.attachmentsLocked": "附件已随首次执行固定：执行记录不快照附件，修改请用「复制为新任务」。",
			"new.duplicateTitle": "New Task (Copy)",
			"new.archiveOriginal": "Archive original task upon creation",
			"detail.prompt": "Run Prompt",
			"detail.description": "Description",
			"detail.expand": "Show more",
			"detail.collapse": "Collapse",
			"detail.execution": "Execution History",
			"detail.execution.showAll": "Show all {count}",
			"detail.execution.summary": "{count} runs · latest {time} · {result}",
			"detail.noExecution": "Not executed yet",
			"detail.run": "Run",
			"detail.rerun": "Run Again",
			"detail.delete": "Deleted",
			"detail.archive": "Archived",
			"detail.restore": "Restore",
			"detail.archivedAt": "Archived · {time}",
			"detail.viewSession": "View Session",
			"detail.noSession": "No session",
			"detail.executionStarted": "Started",
			"detail.execution.initiator": "Initiated by session {session}",
			"detail.execution.external": "Completed outside this Host by {agent}",
			"detail.executionEnded": "Ended",
			"detail.result.succeeded": "Done",
			"detail.result.failed": "Failed",
			"detail.result.cancelled": "Cancelled",
			"detail.result.running": "In Progress",
			"delete.title": "Delete Task",
			"delete.confirm": "Delete \"{name}\"? This cannot be undone.",
			"delete.ok": "Deleted",
			"delete.cancel": "Cancel",
			"status.move.backlog": "Move to Backlog",
			"status.move.todo": "Move to To Do",
			"status.move.running": "Move to Running",
			"status.move.done": "Move to Done",
			"status.move.failed": "Move to Failed",
			"exec.error.noWorkspace": "This card has no workspace pinned; choose one on the card before it can run",
			"exec.error.legacyAgentTeams": "This card has unfinished subtasks, which run through the LiangShen dispatcher preset, but this deployment runs the legacy Agent Teams runtime and cannot orchestrate; disable that runtime and restart the Host, or finish the subtasks before running",
			"exec.error.promptRejected": "Prompt rejected",
			"run.failed": "Run failed: {error}",
			"time.justNow": "just now",
			"detail.schedule": "Scheduled Runs",
			"detail.schedule.enable": "Enable scheduled runs",
			"detail.schedule.cron": "Cron expression",
			"detail.schedule.presets": "Preset",
			"detail.schedule.preset.daily9": "Every day 09:00",
			"detail.schedule.preset.hourly": "Every hour",
			"detail.schedule.preset.tenMin": "Every 10 minutes",
			"detail.schedule.preset.weeklyMon9": "Every Monday 09:00",
			"detail.schedule.nextRun": "Next run",
			"detail.schedule.lastTriggered": "Last triggered",
			"detail.schedule.invalid": "Invalid cron expression",
			"detail.schedule.notScheduled": "Not scheduled yet",
			"detail.schedule.dueSoon": "Due soon",
			"detail.schedule.timeZone": "Time zone",
			"detail.schedule.timeZoneHost": "Host time zone ({timeZone})",
			"detail.schedule.timeZoneHostUnknown": "Host time zone (unknown)",
			"detail.schedule.timeZoneHint": "The cron wall clock is read in this zone; daylight-saving gaps are skipped and a repeated time fires once.",
			"detail.schedule.timeZoneSearch": "Search time zones…",
			"detail.schedule.timeZoneNone": "No matching time zone",
			"detail.schedule.nextRunOverdue": "Overdue by {duration}",
			"detail.schedule.duration.days": "{count}d",
			"detail.schedule.duration.hours": "{count}h",
			"detail.schedule.duration.minutes": "{count}m",
			"detail.schedule.duration.seconds": "{count}s",
			"detail.schedule.mode": "Mode",
			"detail.schedule.mode.cron": "Recurring",
			"detail.schedule.mode.once": "once",
			"detail.schedule.at": "Run at",
			"detail.schedule.atHint": "Planned instant, read in the selected zone; it must be in the future.",
			"detail.schedule.atInvalid": "Choose a valid future time",
			"detail.schedule.plannedAt": "Planned time",
			"detail.schedule.zoneOnceHint": "The chosen instant is read in this zone.",
			"detail.schedule.maxRuns": "Run limit",
			"detail.schedule.maxRunsUnlimited": "Unlimited",
			"detail.schedule.maxRunsValue": "At most {count} runs",
			"detail.schedule.maxRunsCustom": "Custom",
			"detail.schedule.maxRunsInvalid": "The run limit must be a positive whole number",
			"detail.schedule.runs": "Ran {done}/{total}",
			"detail.schedule.runsUnlimited": "Ran {done}",
			"detail.schedule.remaining": "{count} left",
			"detail.schedule.cancel": "Cancel schedule",
			"detail.schedule.summary.off": "Off",
			"detail.schedule.summary.on": "On · next {next}",
			"detail.schedule.summary.onFull": "On · {plan} · next {next}",
			"detail.schedule.summary.planOnce": "once at {time}",
			"detail.schedule.summary.planCron": "recurring {cron}",
			"detail.schedule.ended": "Schedule ended: {reason}",
			"detail.schedule.skipped": "Last skip: {reason}",
			"detail.schedule.stop.fired": "the one-shot ran",
			"detail.schedule.stop.limit": "the run limit was reached",
			"detail.schedule.stop.no-target": "the plan has no reachable occurrence",
			"detail.schedule.stop.missed": "the instant was missed and skipped",
			"detail.schedule.stop.busy": "the task was already running, so the occurrence was skipped",
			"detail.schedule.stop.permission": "a permission awaited human confirmation, so the occurrence was skipped",
			"detail.schedule.stop.launch-failed": "the launch failed before any execution existed, so the run was refunded",
			"card.scheduled": "scheduled",
			"card.scheduledOnce": "once",
			"new.workspace": "Workspace",
			"new.agentPreset": "Agent preset",
			"new.permission": "Permission",
			"new.model": "Model",
			"exec.workspace.recent": "Most recent (default)",
			"exec.mode.inherit": "Inherit (deployment default)",
			"exec.mode.inheritWith": "Inherit (deployment default: {preset})",
			"exec.mode.builtinGroup": "Built-in presets",
			"exec.mode.customGroup": "Custom presets",
			"preset.builtin.standard": "Standard",
			"preset.builtin.ptc": "PTC (programmatic tool calling)",
			"preset.builtin.minimal": "Minimal",
			"preset.builtin.cordis": "Cordis",
			"exec.mode.defaultSuffix": " (default)",
			"exec.mode.brokenSuffix": " (unavailable)",
			"exec.mode.removed": " (removed)",
			"exec.permission.default": "Session default",
			"exec.permission.inheritParent": "Inherit parent ({permission})",
			"exec.permission.read-only": "Read-only",
			"exec.permission.workspace-write": "Workspace Write",
			"exec.permission.danger-full-access": "Full Access",
			"exec.model.default": "Host default (agent-default-model)",
			"exec.model.unknown": " (unknown / fallback to default)",
			"exec.reasoning": "Reasoning effort",
			"exec.reasoning.inherit": "Model or Host default",
			"exec.reasoning.unknown": " (unknown effort)",
			"exec.reasoning.hint.pickModel": "Pin a model first, then choose its reasoning effort.",
			"exec.reasoning.hint.unknownModel": "The current roster cannot confirm this model's effort levels; the stored value is kept as it is.",
			"exec.reasoning.hint.noEfforts": "This model offers no selectable reasoning effort, so the model or Host default always applies.",
			"exec.reasoning.hint.inherit": "Leave it empty to follow the model or Host default.",
			"exec.reuseSession": "Continue in the same conversation",
			"exec.reuseSessionHint": "开启后，本任务的后续执行在上一次会话里继续（该会话空闲、仍存在且未被归档时），不再每次新建对话；该会话被归档时本次改开新对话。每次复用时都会重新应用上面钉住的权限与模型。",
			"exec.reuseSessionHint.short": "后续执行复用上一次的空闲会话（归档则新开）",
			"detail.executionSettings": "Execution Settings",
			"detail.settings.run": "Run Mode",
			"detail.settings.summary.none": "Not enabled",
			"detail.settings.summary.reuseSession": "Same conversation",
			"exec.hint": "Applied when the task runs: the workspace decides where the execution session lands; the agent preset composes the session (tool face and prompt sections); the permission is applied through the /permission command. Blank inherits the deployment default.",
			"exec.hint.short": "Blank inherits the deployment default; applied at run time",
			"settings.title": "Task Board",
			"settings.description": "Task orchestration and agent announcement.",
			"settings.enabled": "Master switch",
			"settings.enabledCardHint": "Announcement, sleep protection and subtask depth.",
			"settings.enabledHint": "When off, the sidebar entry and board view are hidden and the task_board_* agent tools are unregistered; while on, any session can read and drive the board, its subtasks and its schedules through those tools.",
			"settings.enabledHintBrief": "Off hides the entry and board view and unregisters the task_board_* tools.",
			"settings.announceToAgent": "Announce to agents",
			"settings.announceToAgentHint": "On: every agent system prompt includes a note about this board. Off: no announcement; agents learn about the board only when you mention it.",
			"settings.announceToAgentHintBrief": "Every system prompt carries a note about this board.",
			"settings.preventIdleSleep": "Prevent idle system sleep",
			"settings.preventIdleSleepHint": "Off by default. When enabled, the Host prevents idle system sleep while any DSH session runs, any schedule is enabled, or session state is not yet known. The display may still turn off.",
			"settings.preventIdleSleepHintBrief": "Blocks idle system sleep while a session runs or a schedule is enabled.",
			"settings.trustForwardedProxy": "Trust forwarded requests",
			"settings.trustForwardedProxyHint": "Off by default. While it is off the fence behaves exactly as if the setting did not exist: a request carrying CF-Connecting-IP or X-Forwarded-For is never treated as local. Turn it on only when the reverse proxy or tunnel is one you (the operator) run yourself and it dials this machine loopback upstream (127.0.0.1:<port>): even then such a request must still carry a browser same-origin marker, and an explicit cross-site request stays refused. Do not enable it for a reverse proxy hosted by a third party, which can forge those markers on your behalf.",
			"settings.trustForwardedProxyHintBrief": "On only for a proxy of your own that dials this machine loopback.",
			"settings.powerBoundary": "Closing the lid, hibernate, shutdown or a low battery is outside the guarantee.",
			"settings.powerError": "Latest power-protection error: {error}",
			"settings.powerPhase": "Protection",
			"settings.powerPlatform": "Platform",
			"settings.powerRunning": "Running sessions",
			"settings.powerSchedules": "Enabled schedules",
			"settings.powerUnknown": "Unknown",
			"settings.inherit": "Inherit",
			"settings.on": "On",
			"settings.off": "Off",
			"settings.overridden": "Changed",
			"settings.reset": "Restore default",
			"settings.notExposed": "This DSH version does not open the task board settings.",
			"settings.readOnly": "Settings are read-only.",
			"settings.expand": "Show settings",
			"settings.collapse": "Hide settings",
			"settings.saveFailed": "Not saved.",
			"settings.invalidNumber": "Enter a number, or leave it empty for the default.",
			"settings.sessionPollSeconds": "Session poll interval (seconds)",
			"settings.sessionPollSecondsHint": "Default 5. The Host reads the DSH session roster only while the board has something to reconcile: a running card or an open execution. With neither it stops polling and never re-scans the persisted session directory. Range 1 to 300 seconds: a shorter interval settles runs sooner and costs the Host more.",
			"settings.sessionPollSecondsHintBrief": "How often sessions are checked; shorter settles sooner.",
			"settings.maxSubtaskDepth": "Subtask depth limit",
			"settings.maxSubtaskDepthHint": "Default 1: a task may carry one level of subtasks, and a subtask cannot create or link further subtasks. Maximum 3. The limit only decides how deep the tree under one card can go: a run still opens that card's own single session and dispatches its subtasks itself, so the depth never changes how many sessions a run opens.",
			"settings.maxSubtaskDepthHintBrief": "How deep subtasks may go.",
			"settings.maxSubtaskDepthOption": "{depth} levels",
			"settings.runLaunchWidth": "Concurrent run launches",
			"settings.runLaunchWidthHint": "Default 3. When several cards want to run at the same time, a manual run, a re-run and a due schedule alike, only this many runs are admitted at once: each creates its session and queues its prompt, and the rest wait their turn. Running one card always opens just that card's own session, so this value never changes the shape of a single-card run. The default comes from this repository's measured guidance for heavy implementation subagents (at most three). Range 1 to 16: a larger width starts runs sooner and costs the Host more memory and swap. Edited during a run, it bounds the launches that have not been admitted yet.",
			"settings.runLaunchWidthHintBrief": "How many runs start at once; the rest wait.",
			"settings.spendBudgetTokens": "Daily token cap",
			"settings.spendBudgetTokensHint": "Default 0 means no gate: behavior is exactly what it was before this setting existed, with no ledger read and no counting. With a positive cap, once today's measured spend reaches it a manual run or re-run is refused and the caller sees that message as the refusal, while a due schedule writes the reason to the scheduler error and skips that occurrence without spending a planned run — raising the cap, or the local day rolling over, lets the next trigger run as usual. The unit is tokens rather than money: the usage ledger prices only DeepSeek's own routes and stays 0 on every other route. Today's spend is that ledger's local-date bucket summed over input, cache read/write and output, the same measure the usage panel shows.",
			"settings.spendBudgetTokensHintBrief": "Past today's cap, manual runs are refused and due schedules skip.",
			"settings.cardDefaultsTitle": "New-card defaults",
			"settings.cardDefaultsCardHint": "What the new-task dialog opens with: agent preset, permission, model and reasoning effort. Blank sets nothing, so creating a card behaves exactly as it does unconfigured. They are only prefills and change no existing meaning, and every new card stays editable; the default reasoning effort applies only while a card ends up on the configured default model.",
			"settings.cardDefaultsCardBrief": "What a new card opens with: preset, permission, model and effort.",
			"settings.cardDefaultModeHint": "Blank pins nothing: a new card keeps following the deployment default preset. A target resolves as the explicit choice in the new-task dialog, then the value carried over from the source card or parent, then this default; a subtask keeps what its parent already pinned.",
			"settings.cardDefaultModeHintBrief": "Blank prefills nothing, so a new card keeps the deployment default preset.",
			"settings.cardDefaultPermissionHint": "Blank sets nothing (the session default applies). A default above the session permission baseline is still only a prefill: the card still needs a human confirmation before it may run. A subtask never carries its parent permission; this default fills in only where the parent pinned none.",
			"settings.cardDefaultPermissionHintBrief": "Blank sets nothing. A default above the session baseline still needs a human confirmation.",
			"settings.cardDefaultModelHint": "Blank is the host default (agent-default-model). An explicit choice in the dialog wins over the value carried over from the source card or parent, which wins over this default; a caller that pins a model of its own borrows no default reasoning level.",
			"settings.cardDefaultModelHintBrief": "Blank is the host default model, and an explicit dialog choice always wins over it.",
			"detail.parent": "Parent task",
			"detail.parent.open": "Open parent task",
			"detail.subtasks": "subtask",
			"detail.subtasks.empty": "No subtasks yet",
			"detail.subtasks.add": "Add subtask",
			"detail.subtasks.link": "Link an existing task",
			"detail.subtasks.detach": "Detach",
			"detail.subtasks.runningLock": "This subtask is running; it can be detached or re-linked once it settles",
			"detail.subtasks.runHint": "Running this card opens one session, this card's own: it reads the {count} unfinished subtasks below, dispatches them in dependency order, and writes each subtask conclusion back once they finish. While any subtask is still unfinished, the run uses the liangshen preset; if that preset is missing, the run is refused outright.",
			"detail.subtasks.runHintSettled": "Every subtask already sits in the done column, so this run opens only this card's own session and leaves them alone. To run one again, move it back to the todo column or run it on its own.",
			"detail.subtasks.waiting": "Waiting for subtasks",
			"detail.subtasks.depthLimit": "The subtask depth limit is {depth}; a subtask cannot create or link further subtasks.",
			"detail.subtasks.hostOnly": "Connect to the Host to create or link subtasks.",
			"new.subtaskTitle": "New Subtask",
			"new.subtaskInherit": "Execution settings left unset inherit the parent (workspace, mode, permission, model); override any of them here.",
			"link.subtask.title": "Link an existing task",
			"link.subtask.hint": "Only an on-board task without a parent can be linked; it then becomes a subtask of this task.",
			"link.subtask.empty": "No task can be linked",
			"link.subtask.confirm": "links",
			"card.subtask": "subtask",
			"card.subtasks": "{count} subtasks",
			"card.subtasksFailed": "{count} failed",
			"card.subtasksRunning": "{count} running",
			"card.subtasksBreakdown": "Subtasks {total}: {done} done, {running} running, {failed} failed",
			"card.result.succeeded": "last succeeded",
			"card.result.failed": "last failed",
			"card.result.cancelled": "last cancelled",
			"card.declared": "set by hand",
			"card.declaredHint": "The column disagrees with the latest run: it was set by a manual move or an external system (such as a closed issue), not by that run settling.",
			"card.openSession": "Open the latest execution session",
			"card.tagsLabel": "labels {tags}",
			"card.time.created": "Created {time}",
			"card.time.started": "Running {time}",
			"card.time.settled": "Settled {time}",
			"card.time.archived": "Archived {time}",
			"card.time.updated": "Updated {time}",
			"board.density.compact": "Switch to compact cards",
			"board.density.comfortable": "Switch to full cards",
			"board.source.local": "Local tasks",
			"board.group.today": "Today",
			"board.group.week": "Last 7 days",
			"board.group.earlier": "Earlier",
			"board.group.expand": "Show {count}",
			"board.group.collapse": "Collapse",
			"board.hideSubtasks": "Hide subtasks",
			"board.showSubtasks": "Show subtasks",
			"board.subtaskFilterHint": "The board shows parent tasks only; a text or label filter reveals the subtasks automatically.",
			"settings.enabledTopic": "Base"
		};
		/** en dictionary, complete against the zh key set. */
		const en = {
			"entry.label": "Task Board",
			"board.title": "Task Board",
			"board.close": "Back to chat",
			"board.new": "New Task",
			"board.search": "Filter tasks…",
			"board.empty": "No tasks in this column",
			"board.filterAll": "All",
			"board.archive": "Archive",
			"board.archiveView": "Archived ({count})",
			"board.backToBoard": "Back to board",
			"archive.empty": "No archived tasks",
			"board.status": "Status",
			"board.status.backlog": "Backlog",
			"board.status.todo": "To Do",
			"board.status.running": "In Progress",
			"board.status.done": "Done",
			"board.status.failed": "Failed",
			"board.runs": "runs",
			"board.pending": "Submitting",
			"board.created": "Created",
			"board.hostError": "Host action failed: {error}",
			"board.hostError.notMounted": "The task board Host API is not mounted: the Host did not load this plugin (not installed, disabled, or its row failed to start). Restart the DSH service and try again",
			"board.hostError.ledgerLocked": "Another DSH process (pid {pid}) holds the task board ledger, so this instance registered no Host API: close that DSH instance, or wait for it to exit and retry. Restarting this instance cannot help (reason: {detail})",
			"board.hostError.degraded": "The task board row degraded during start, so its Host API was not registered: {detail}",
			"board.hostError.unauthorized": "This session is no longer signed in; reload the page and try again",
			"board.hostError.forbidden": "The request did not pass the same-origin fence: the desktop shell or reverse proxy may not have forwarded browser credentials",
			"board.hostError.locked": "The task board ledger is locked: {detail}",
			"board.hostError.timeout": "The Host did not answer within {seconds}s; try again shortly",
			"board.hostError.unreachable": "Cannot reach the local DSH service; make sure it is still running",
			"board.hostError.unexpected": "The Host returned an unrecognized response (HTTP {status})",
			"board.project": "Project",
			"board.projectAll": "All projects",
			"board.projectNew": "New project…",
			"board.projectNewPath": "Project directory (absolute path on the Host)",
			"board.projectNewPathPlaceholder": "e.g. C:\\work\\my-project or /home/me/project",
			"board.projectCreate": "Create project",
			"board.projectCreateFailed": "Could not create the project: {error}",
			"new.aiParse": "Parse with AI",
			"new.aiParseHint": "Paste text copied from somewhere else and let a model turn it into a title, description, and run prompt; the result only fills the form below, so you can edit it before creating the task.",
			"new.aiParsePlaceholder": "Paste the content to turn into a task…",
			"new.aiParseModel": "Model used for parsing",
			"new.aiParseRun": "Parse and fill",
			"new.aiParseCancel": "Cancel parsing",
			"new.aiParseEmpty": "Paste something to parse first",
			"new.aiParseNoModel": "This deployment has no model available; configure a model provider in DSH or pick another model",
			"new.aiParseUnavailable": "The Host has no parse endpoint; restart the DSH service and try again",
			"new.aiParseTimeout": "The model did not answer within {seconds}s; try again or pick a faster model",
			"new.aiParseFailed": "Parsing failed: {error}",
			"board.retryHost": "Retry Host connection",
			"board.hostMeta": "Host time zone {timeZone} · revision {revision}",
			"new.section.parse": "AI Parse",
			"new.section.content": "Task Content",
			"new.section.labels": "Tags",
			"new.section.attachments": "Attachments",
			"new.section.execution": "Execution Settings",
			"new.section.run": "Run Mode",
			"new.section.handover": "Handover",
			"new.section.schedule": "Scheduled Runs",
			"new.summary.none": "Not set",
			"new.summary.labelCount": "{count} tags",
			"new.summary.attachmentCount": "{count} attachments",
			"new.summary.filled": "Filled",
			"new.summary.scheduleOff": "Off",
			"new.title": "Title",
			"new.titlePlaceholder": "What should be done, in one line",
			"new.description": "Description",
			"new.descriptionPlaceholder": "Background, scope, acceptance criteria (optional)",
			"new.prompt": "Run Prompt",
			"new.promptPlaceholder": "The full instruction sent to the agent (title is used when blank)",
			"new.submit": "Create",
			"new.createAndRun": "Create and run",
			"new.cancel": "Cancel",
			"new.required": "Title is required",
			"new.freeze": "Frozen snapshot (optional)",
			"new.freezePlaceholder": "Paste a <<<FREEZE ... >>>FREEZE block from a session; it parses into goal/progress/next (optional)",
			"detail.freeze": "Frozen snapshot",
			"detail.freeze.goal": "Goal",
			"detail.freeze.progress": "Progress",
			"detail.freeze.next": "Next",
			"detail.freeze.frozenAt": "Frozen at {time}",
			"detail.freeze.frozenBy": "Source session {session}",
			"detail.freeze.redacted": "Sensitive patterns were detected in the frozen text and replaced with [REDACTED]; review manually before resuming.",
			"card.frozen": "frozen",
			"new.handover": "Handover references (optional)",
			"new.handoverPlaceholder": "One doc/script reference per line; when filled, the pinned triplet picked above (workspace/mode/permission) is attached to the card as a handover bundle",
			"detail.handover": "Handover bundle",
			"detail.handover.bundledAt": "Bundled at {time}",
			"detail.handover.references": "References",
			"new.tags": "Tags (optional)",
			"new.tagsHint": "Tags drive the card badges and the board filter; a row with an execution hint is injected ahead of the prompt on every run, an empty one is display-only.",
			"new.tagName": "Tag name",
			"new.tagNamePlaceholder": "e.g. Work",
			"new.tagPrompt": "Execution hint (optional)",
			"new.tagPromptPlaceholder": "e.g. Archive artefacts under 02-work/",
			"new.tagAdd": "Add tag",
			"new.tagRemove": "Remove tag {name}",
			"new.attachments": "Attachments",
			"new.attachmentsHint": "Drag, paste, or pick files; they are uploaded when the card is saved. Images travel with the execution, plain files reach the session as read-only paths.",
			"new.attachments.drop": "Drop files here, or paste them",
			"new.attachments.pick": "Choose files",
			"new.attachments.remove": "Remove attachment {name}",
			"new.attachments.limitCount": "A card carries at most {count} attachments",
			"new.attachments.limitImages": "This deployment admits at most {count} images per message",
			"new.attachments.limitImageBytes": "The images exceed the deployment limit of {size}",
			"new.attachments.limitSize": "{name} exceeds the per-attachment limit of {size}",
			"new.attachments.limitTotal": "The attachments exceed the total limit of {size}",
			"new.attachments.unavailable": "This deployment serves no attachment storage, so nothing can be uploaded",
			"new.attachments.uploading": "uploading",
			"detail.attachments": "Attachments",
			"detail.attachments.removeHint": "Removing an attachment drops the reference on the card; the stored file itself is not physically deleted.",
			"board.tagFilter": "Filter by tag",
			"board.tagFilterClear": "Clear tag filter",
			"board.tagEmpty": "No task carries all of these tags",
			"board.tagManage": "Manage labels",
			"tags.title": "Label manager",
			"tags.hint": "Labels feed the board filter and the card badges. Renaming writes to every card (merging into a label that already exists), and deleting removes the label from every task including archived ones; the tasks themselves are untouched.",
			"tags.empty": "No labels are in use.",
			"tags.usage": "{count} tasks",
			"tags.rename": "Rename",
			"tags.renameLabel": "Rename the label {name}",
			"tags.delete": "Delete",
			"tags.deleteTitle": "Delete label",
			"tags.deleteConfirm": "Remove the label \"{name}\" from {count} task(s)? Its execution hint is removed with it; the tasks themselves are unaffected.",
			"tags.deleteOk": "Delete",
			"tags.save": "Save",
			"tags.mergeHint": "Merges into the existing label \"{name}\"",
			"tags.renameFailed": "The rename was not accepted.",
			"tags.deleteFailed": "The deletion was not accepted.",
			"tags.cleanupHint": "Labels carried by fewer tasks than the threshold, where every one of those tasks is done or failed, are cleared in one pass. Deletion cannot be undone; the tasks themselves are unaffected.",
			"tags.help": "Label manager help",
			"tags.cleanupThreshold": "Fewer than",
			"tags.cleanup": "Clear",
			"tags.cleanupEmpty": "No label matches.",
			"tags.cleanupTitle": "Clear labels",
			"tags.cleanupConfirm": "Clear {count} label(s): {names} (the number in brackets is how many tasks carry that label). Their execution hints are removed with them; deletion cannot be undone, and the tasks themselves are unaffected.",
			"tags.cleanupOk": "Clear",
			"tags.cleanupFailed": "{count} label(s) were not cleared.",
			"tags.done": "Done",
			"detail.permissionPending": "Permission pending confirmation: this card's effective permission ({permission}) is above the session default; manual runs and cron are refused until a human confirms.",
			"detail.permissionConfirm": "Confirm permission binding",
			"detail.permissionConfirmed": "Permission confirmed · {time}",
			"detail.title": "Task Detail",
			"detail.edit": "Edit",
			"detail.editTags": "Edit tags",
			"detail.duplicate": "Duplicate Task",
			"detail.duplicateAndEdit": "Edit as New Copy",
			"detail.more": "More actions",
			"detail.moveTo": "Move to…",
			"detail.close": "Close",
			"edit.title": "Edit Task",
			"edit.save": "Save",
			"edit.attachmentsLocked": "Attachments froze with the first run: execution records do not snapshot attachments; use Duplicate as new copy to change them.",
			"new.duplicateTitle": "New Task (Copy)",
			"new.archiveOriginal": "Archive original task upon creation",
			"detail.prompt": "Run Prompt",
			"detail.description": "Description",
			"detail.expand": "Show more",
			"detail.collapse": "Show less",
			"detail.execution": "Execution History",
			"detail.execution.showAll": "Show all {count}",
			"detail.execution.summary": "{count} runs · latest {time} · {result}",
			"detail.noExecution": "Not executed yet",
			"detail.run": "Run",
			"detail.rerun": "Run Again",
			"detail.delete": "Delete",
			"detail.archive": "Archive",
			"detail.restore": "Restore",
			"detail.archivedAt": "Archived · {time}",
			"detail.viewSession": "View Session",
			"detail.noSession": "No session",
			"detail.executionStarted": "Started",
			"detail.execution.initiator": "Initiated by session {session}",
			"detail.execution.external": "Completed outside this Host by {agent}",
			"detail.executionEnded": "Ended",
			"detail.result.succeeded": "Succeeded",
			"detail.result.failed": "Failed",
			"detail.result.cancelled": "Cancelled",
			"detail.result.running": "Running",
			"delete.title": "Delete Task",
			"delete.confirm": "Delete \"{name}\"? This cannot be undone.",
			"delete.ok": "Delete",
			"delete.cancel": "Cancel",
			"status.move.backlog": "Move to Backlog",
			"status.move.todo": "Move to To Do",
			"status.move.running": "Move to Running",
			"status.move.done": "Move to Done",
			"status.move.failed": "Move to Failed",
			"exec.error.noWorkspace": "This card has no workspace pinned; choose one on the card before it can run",
			"exec.error.legacyAgentTeams": "This card has unfinished subtasks, which run through the LiangShen dispatcher preset, but this deployment runs the legacy Agent Teams runtime and cannot orchestrate; disable that runtime and restart the Host, or finish the subtasks before running",
			"exec.error.promptRejected": "Prompt rejected",
			"run.failed": "Run failed: {error}",
			"time.justNow": "just now",
			"detail.schedule": "Scheduled Runs",
			"detail.schedule.enable": "Enable scheduled runs",
			"detail.schedule.cron": "Cron expression",
			"detail.schedule.presets": "Presets",
			"detail.schedule.preset.daily9": "Every day 09:00",
			"detail.schedule.preset.hourly": "Every hour",
			"detail.schedule.preset.tenMin": "Every 10 minutes",
			"detail.schedule.preset.weeklyMon9": "Every Monday 09:00",
			"detail.schedule.nextRun": "Next run",
			"detail.schedule.lastTriggered": "Last triggered",
			"detail.schedule.invalid": "Invalid cron expression",
			"detail.schedule.notScheduled": "Not scheduled yet",
			"detail.schedule.dueSoon": "Due soon",
			"detail.schedule.timeZone": "Time zone",
			"detail.schedule.timeZoneHost": "Host time zone ({timeZone})",
			"detail.schedule.timeZoneHostUnknown": "Host time zone (unknown)",
			"detail.schedule.timeZoneHint": "The cron wall clock is read in this zone; daylight-saving gaps are skipped and a repeated time fires once.",
			"detail.schedule.timeZoneSearch": "Search time zones…",
			"detail.schedule.timeZoneNone": "No matching time zone",
			"detail.schedule.nextRunOverdue": "Overdue by {duration}",
			"detail.schedule.duration.days": "{count}d",
			"detail.schedule.duration.hours": "{count}h",
			"detail.schedule.duration.minutes": "{count}m",
			"detail.schedule.duration.seconds": "{count}s",
			"detail.schedule.mode": "Mode",
			"detail.schedule.mode.cron": "Recurring",
			"detail.schedule.mode.once": "Once",
			"detail.schedule.at": "Run at",
			"detail.schedule.atHint": "Planned instant, read in the selected zone; it must be in the future.",
			"detail.schedule.atInvalid": "Choose a valid future time",
			"detail.schedule.plannedAt": "Planned time",
			"detail.schedule.zoneOnceHint": "The chosen instant is read in this zone.",
			"detail.schedule.maxRuns": "Run limit",
			"detail.schedule.maxRunsUnlimited": "Unlimited",
			"detail.schedule.maxRunsValue": "At most {count} runs",
			"detail.schedule.maxRunsCustom": "Custom",
			"detail.schedule.maxRunsInvalid": "The run limit must be a positive whole number",
			"detail.schedule.runs": "Ran {done}/{total}",
			"detail.schedule.runsUnlimited": "Ran {done}",
			"detail.schedule.remaining": "{count} left",
			"detail.schedule.cancel": "Cancel schedule",
			"detail.schedule.summary.off": "Off",
			"detail.schedule.summary.on": "On · next {next}",
			"detail.schedule.summary.onFull": "On · {plan} · next {next}",
			"detail.schedule.summary.planOnce": "once at {time}",
			"detail.schedule.summary.planCron": "recurring {cron}",
			"detail.schedule.ended": "Schedule ended: {reason}",
			"detail.schedule.skipped": "Last skip: {reason}",
			"detail.schedule.stop.fired": "the one-shot ran",
			"detail.schedule.stop.limit": "the run limit was reached",
			"detail.schedule.stop.no-target": "the plan has no reachable occurrence",
			"detail.schedule.stop.missed": "the instant was missed and skipped",
			"detail.schedule.stop.busy": "the task was already running, so the occurrence was skipped",
			"detail.schedule.stop.permission": "a permission awaited human confirmation, so the occurrence was skipped",
			"detail.schedule.stop.launch-failed": "the launch failed before any execution existed, so the run was refunded",
			"card.scheduled": "scheduled",
			"card.scheduledOnce": "once",
			"new.workspace": "Workspace",
			"new.agentPreset": "Agent preset",
			"new.permission": "Permission",
			"new.model": "Model",
			"exec.workspace.recent": "Most recent (default)",
			"exec.mode.inherit": "Inherit (deployment default)",
			"exec.mode.inheritWith": "Inherit (deployment default: {preset})",
			"exec.mode.builtinGroup": "Built-in presets",
			"exec.mode.customGroup": "Custom presets",
			"preset.builtin.standard": "Standard",
			"preset.builtin.ptc": "PTC (programmatic tool calling)",
			"preset.builtin.minimal": "Minimal",
			"preset.builtin.cordis": "Cordis",
			"exec.mode.defaultSuffix": " (default)",
			"exec.mode.brokenSuffix": " (unavailable)",
			"exec.mode.removed": " (removed)",
			"exec.permission.default": "Session default",
			"exec.permission.inheritParent": "Inherit parent ({permission})",
			"exec.permission.read-only": "Read-only",
			"exec.permission.workspace-write": "Workspace Write",
			"exec.permission.danger-full-access": "Full Access",
			"exec.model.default": "Host default (agent-default-model)",
			"exec.model.unknown": " (unknown / fallback to default)",
			"exec.reasoning": "Reasoning effort",
			"exec.reasoning.inherit": "Model or Host default",
			"exec.reasoning.unknown": " (unknown effort)",
			"exec.reasoning.hint.pickModel": "Pin a model first, then choose its reasoning effort.",
			"exec.reasoning.hint.unknownModel": "The current roster cannot confirm this model's effort levels; the stored value is kept as it is.",
			"exec.reasoning.hint.noEfforts": "This model offers no selectable reasoning effort, so the model or Host default always applies.",
			"exec.reasoning.hint.inherit": "Leave it empty to follow the model or Host default.",
			"exec.reuseSession": "Continue in the same conversation",
			"exec.reuseSessionHint": "When on, later runs continue in the previous session (when that session is idle, still exists and is not archived) instead of starting a new conversation each time; an archived session makes that run start a fresh conversation. The pinned permission and model above are re-applied on every reuse.",
			"exec.reuseSessionHint.short": "Later runs reuse the previous idle session (a fresh one if archived)",
			"detail.executionSettings": "Execution Settings",
			"detail.settings.run": "Run Mode",
			"detail.settings.summary.none": "Not enabled",
			"detail.settings.summary.reuseSession": "Same conversation",
			"exec.hint": "Applied when the task runs: the workspace decides where the execution session lands; the agent preset composes the session (tool face and prompt sections); the permission is applied through the /permission command. Blank inherits the deployment default.",
			"exec.hint.short": "Blank inherits the deployment default; applied at run time",
			"settings.title": "Task Board",
			"settings.description": "Task orchestration and agent announcement.",
			"settings.enabled": "Master switch",
			"settings.enabledCardHint": "Announcement, sleep protection and subtask depth.",
			"settings.enabledHint": "When off, the sidebar entry and board view are hidden and the task_board_* agent tools are unregistered; while on, any session can read and drive the board, its subtasks and its schedules through those tools.",
			"settings.enabledHintBrief": "Off hides the entry and board view and unregisters the task_board_* tools.",
			"settings.announceToAgent": "Announce to agents",
			"settings.announceToAgentHint": "On: every agent system prompt includes a note about this board. Off: no announcement; agents learn about the board only when you mention it.",
			"settings.announceToAgentHintBrief": "Every system prompt carries a note about this board.",
			"settings.preventIdleSleep": "Prevent idle system sleep",
			"settings.preventIdleSleepHint": "Off by default. When enabled, the Host prevents idle system sleep while any DSH session runs, any schedule is enabled, or session state is not yet known. The display may still turn off.",
			"settings.preventIdleSleepHintBrief": "Blocks idle system sleep while a session runs or a schedule is enabled.",
			"settings.trustForwardedProxy": "Trust forwarded requests",
			"settings.trustForwardedProxyHint": "Off by default. While it is off the fence behaves exactly as if the setting did not exist: a request carrying CF-Connecting-IP or X-Forwarded-For is never treated as local. Turn it on only when the reverse proxy or tunnel is one you (the operator) run yourself and it dials this machine loopback upstream (127.0.0.1:<port>): even then such a request must still carry a browser same-origin marker, and an explicit cross-site request stays refused. Do not enable it for a reverse proxy hosted by a third party, which can forge those markers on your behalf.",
			"settings.trustForwardedProxyHintBrief": "On only for a proxy of your own that dials this machine loopback.",
			"settings.powerBoundary": "Closing the lid, hibernate, shutdown or a low battery is outside the guarantee.",
			"settings.powerError": "Latest power-protection error: {error}",
			"settings.powerPhase": "Protection",
			"settings.powerPlatform": "Platform",
			"settings.powerRunning": "Running sessions",
			"settings.powerSchedules": "Enabled schedules",
			"settings.powerUnknown": "unknown",
			"settings.inherit": "Inherit",
			"settings.on": "On",
			"settings.off": "Off",
			"settings.overridden": "Changed",
			"settings.reset": "Reset to default",
			"settings.notExposed": "This DSH version does not open the task board settings.",
			"settings.readOnly": "Settings are read-only.",
			"settings.expand": "Show settings",
			"settings.collapse": "Hide settings",
			"settings.saveFailed": "Not saved.",
			"settings.invalidNumber": "Enter a number, or leave it empty for the default.",
			"settings.sessionPollSeconds": "Session poll interval (seconds)",
			"settings.sessionPollSecondsHint": "Default 5. The Host reads the DSH session roster only while the board has something to reconcile: a running card or an open execution. With neither it stops polling and never re-scans the persisted session directory. Range 1 to 300 seconds: a shorter interval settles runs sooner and costs the Host more.",
			"settings.sessionPollSecondsHintBrief": "How often sessions are checked; shorter settles sooner.",
			"settings.maxSubtaskDepth": "Subtask depth limit",
			"settings.maxSubtaskDepthHint": "Default 1: a task may carry one level of subtasks, and a subtask cannot create or link further subtasks. Maximum 3. The limit only decides how deep the tree under one card can go: a run still opens that card's own single session and dispatches its subtasks itself, so the depth never changes how many sessions a run opens.",
			"settings.maxSubtaskDepthHintBrief": "How deep subtasks may go.",
			"settings.maxSubtaskDepthOption": "{depth} levels",
			"settings.runLaunchWidth": "Concurrent run launches",
			"settings.runLaunchWidthHint": "Default 3. When several cards want to run at the same time, a manual run, a re-run and a due schedule alike, only this many runs are admitted at once: each creates its session and queues its prompt, and the rest wait their turn. Running one card always opens just that card's own session, so this value never changes the shape of a single-card run. The default comes from this repository's measured guidance for heavy implementation subagents (at most three). Range 1 to 16: a larger width starts runs sooner and costs the Host more memory and swap. Edited during a run, it bounds the launches that have not been admitted yet.",
			"settings.runLaunchWidthHintBrief": "How many runs start at once; the rest wait.",
			"settings.spendBudgetTokens": "Daily token cap",
			"settings.spendBudgetTokensHint": "Default 0 means no gate: behavior is exactly what it was before this setting existed, with no ledger read and no counting. With a positive cap, once today's measured spend reaches it a manual run or re-run is refused and the caller sees that message as the refusal, while a due schedule writes the reason to the scheduler error and skips that occurrence without spending a planned run — raising the cap, or the local day rolling over, lets the next trigger run as usual. The unit is tokens rather than money: the usage ledger prices only DeepSeek's own routes and stays 0 on every other route. Today's spend is that ledger's local-date bucket summed over input, cache read/write and output, the same measure the usage panel shows.",
			"settings.spendBudgetTokensHintBrief": "Past today's cap, manual runs are refused and due schedules skip.",
			"settings.cardDefaultsTitle": "New-card defaults",
			"settings.cardDefaultsCardHint": "What the new-task dialog opens with: agent preset, permission, model and reasoning effort. Blank sets nothing, so creating a card behaves exactly as it does unconfigured. They are only prefills and change no existing meaning, and every new card stays editable; the default reasoning effort applies only while a card ends up on the configured default model.",
			"settings.cardDefaultsCardBrief": "What a new card opens with: preset, permission, model and effort.",
			"settings.cardDefaultModeHint": "Blank pins nothing: a new card keeps following the deployment default preset. A target resolves as the explicit choice in the new-task dialog, then the value carried over from the source card or parent, then this default; a subtask keeps what its parent already pinned.",
			"settings.cardDefaultModeHintBrief": "Blank prefills nothing, so a new card keeps the deployment default preset.",
			"settings.cardDefaultPermissionHint": "Blank sets nothing (the session default applies). A default above the session permission baseline is still only a prefill: the card still needs a human confirmation before it may run. A subtask never carries its parent permission; this default fills in only where the parent pinned none.",
			"settings.cardDefaultPermissionHintBrief": "Blank sets nothing. A default above the session baseline still needs a human confirmation.",
			"settings.cardDefaultModelHint": "Blank is the host default (agent-default-model). An explicit choice in the dialog wins over the value carried over from the source card or parent, which wins over this default; a caller that pins a model of its own borrows no default reasoning level.",
			"settings.cardDefaultModelHintBrief": "Blank is the host default model, and an explicit dialog choice always wins over it.",
			"detail.parent": "Parent task",
			"detail.parent.open": "Open parent task",
			"detail.subtasks": "Subtasks",
			"detail.subtasks.empty": "No subtasks yet",
			"detail.subtasks.add": "Add subtask",
			"detail.subtasks.link": "Link existing task",
			"detail.subtasks.detach": "Detach",
			"detail.subtasks.runningLock": "This subtask is running; it can be detached or re-linked once it settles",
			"detail.subtasks.runHint": "Running this card opens one session, this card's own: it reads the {count} unfinished subtasks below, dispatches them in dependency order, and writes each subtask conclusion back once they finish. While any subtask is still unfinished, the run uses the liangshen preset; if that preset is missing, the run is refused outright.",
			"detail.subtasks.runHintSettled": "Every subtask already sits in the done column, so this run opens only this card's own session and leaves them alone. To run one again, move it back to the todo column or run it on its own.",
			"detail.subtasks.waiting": "Waiting for subtasks",
			"detail.subtasks.depthLimit": "The subtask depth limit is {depth}; a subtask cannot create or link further subtasks.",
			"detail.subtasks.hostOnly": "Connect to the Host to create or link subtasks.",
			"new.subtaskTitle": "New Subtask",
			"new.subtaskInherit": "Execution settings left unset inherit the parent (workspace, mode, permission, model); override any of them here.",
			"link.subtask.title": "Link an existing task",
			"link.subtask.hint": "Only an on-board task without a parent can be linked; it then becomes a subtask of this task.",
			"link.subtask.empty": "No task can be linked",
			"link.subtask.confirm": "Link",
			"card.subtask": "subtask",
			"card.subtasks": "{count} subtasks",
			"card.subtasksFailed": "{count} failed",
			"card.subtasksRunning": "{count} running",
			"card.subtasksBreakdown": "Subtasks {total}: {done} done, {running} running, {failed} failed",
			"card.result.succeeded": "last succeeded",
			"card.result.failed": "last failed",
			"card.result.cancelled": "last cancelled",
			"card.declared": "set by hand",
			"card.declaredHint": "The column disagrees with the latest run: it was set by a manual move or an external system (such as a closed issue), not by that run settling.",
			"card.openSession": "Open the latest execution session",
			"card.tagsLabel": "labels {tags}",
			"card.time.created": "Created {time}",
			"card.time.started": "Running {time}",
			"card.time.settled": "Settled {time}",
			"card.time.archived": "Archived {time}",
			"card.time.updated": "Updated {time}",
			"board.density.compact": "Switch to compact cards",
			"board.density.comfortable": "Switch to full cards",
			"board.source.local": "Local tasks",
			"board.group.today": "Today",
			"board.group.week": "Last 7 days",
			"board.group.earlier": "Earlier",
			"board.group.expand": "Show {count}",
			"board.group.collapse": "Collapse",
			"board.hideSubtasks": "Hide subtasks",
			"board.showSubtasks": "Show subtasks",
			"board.subtaskFilterHint": "The board shows parent tasks only; a text or label filter reveals the subtasks automatically.",
			"settings.enabledTopic": "Basics"
		};
		/** Active dictionary, picked by the document language at call time. */
		function dictionary() {
			return (typeof document !== "undefined" && document.documentElement.lang !== "" ? document.documentElement.lang : "zh").toLowerCase().startsWith("zh") ? zh : en;
		}
		/**
		* SDK translate seat wired by the browser apply() once ctx.locale is bound
		* (setRuntimeTranslate). When present it reads the ACTIVE locale at call
		* time, so plain-DOM surfaces (sidebar row, toggles) follow a runtime
		* language switch; the document-language pick above stays only as the
		* unwired fallback (locale service absent, module-scope early callers).
		*/
		let runtimeT;
		/** Wire the SDK translate seat; pass undefined to restore the document-language pick. */
		function setRuntimeTranslate(t) {
			runtimeT = t;
		}
		/** Translate a key with optional {name} template params. */
		function t(key, params) {
			if (runtimeT !== void 0) return runtimeT(key, params);
			let text = dictionary()[key];
			if (params !== void 0) for (const [name, value] of Object.entries(params)) text = text.replaceAll(`{${name}}`, value);
			return text;
		}
		//#endregion
		//#region \0dsh-css:packages/dsh-task-board/src/client/board.module.css.mjs
		var board_module_css_default = {
			"aiParse": "_7D6uKa_aiParse",
			"aiParseRow": "_7D6uKa_aiParseRow",
			"attachmentDrop": "_7D6uKa_attachmentDrop",
			"attachmentDropHint": "_7D6uKa_attachmentDropHint",
			"attachmentList": "_7D6uKa_attachmentList",
			"attachmentMeta": "_7D6uKa_attachmentMeta",
			"attachmentName": "_7D6uKa_attachmentName",
			"attachmentRow": "_7D6uKa_attachmentRow",
			"attachmentThumb": "_7D6uKa_attachmentThumb",
			"backButton": "_7D6uKa_backButton",
			"board": "_7D6uKa_board",
			"boardHeader": "_7D6uKa_boardHeader",
			"boardTitle": "_7D6uKa_boardTitle",
			"boardTools": "_7D6uKa_boardTools",
			"card": "_7D6uKa_card",
			"cardAction": "_7D6uKa_cardAction",
			"cardDecoration": "_7D6uKa_cardDecoration",
			"cardExcerpt": "_7D6uKa_cardExcerpt",
			"cardGroup": "_7D6uKa_cardGroup",
			"cardGroupCount": "_7D6uKa_cardGroupCount",
			"cardGroupHeader": "_7D6uKa_cardGroupHeader",
			"cardKind": "_7D6uKa_cardKind",
			"cardMeta": "_7D6uKa_cardMeta",
			"cardOpen": "_7D6uKa_cardOpen",
			"cardResult": "_7D6uKa_cardResult",
			"cardRun": "_7D6uKa_cardRun",
			"cardRunningLabel": "_7D6uKa_cardRunningLabel",
			"cardRuns": "_7D6uKa_cardRuns",
			"cardSchedule": "_7D6uKa_cardSchedule",
			"cardSession": "_7D6uKa_cardSession",
			"cardSpinner": "_7D6uKa_cardSpinner",
			"cardSpinnerSlot": "_7D6uKa_cardSpinnerSlot",
			"cardStatus": "_7D6uKa_cardStatus",
			"cardStatusText": "_7D6uKa_cardStatusText",
			"cardStatusTrail": "_7D6uKa_cardStatusTrail",
			"cardSubtask": "_7D6uKa_cardSubtask",
			"cardTag": "_7D6uKa_cardTag",
			"cardTags": "_7D6uKa_cardTags",
			"cardTime": "_7D6uKa_cardTime",
			"cardTitle": "_7D6uKa_cardTitle",
			"cardTitleRow": "_7D6uKa_cardTitleRow",
			"cards": "_7D6uKa_cards",
			"clampBody": "_7D6uKa_clampBody",
			"clampToggle": "_7D6uKa_clampToggle",
			"column": "_7D6uKa_column",
			"columnCount": "_7D6uKa_columnCount",
			"columnEmpty": "_7D6uKa_columnEmpty",
			"columnHeader": "_7D6uKa_columnHeader",
			"columnTitle": "_7D6uKa_columnTitle",
			"columns": "_7D6uKa_columns",
			"confirmMessage": "_7D6uKa_confirmMessage",
			"dangerButton": "_7D6uKa_dangerButton",
			"densityToggle": "_7D6uKa_densityToggle",
			"detail": "_7D6uKa_detail",
			"detailBody": "_7D6uKa_detailBody",
			"detailColumn": "_7D6uKa_detailColumn",
			"detailColumns": "_7D6uKa_detailColumns",
			"detailFolds": "_7D6uKa_detailFolds",
			"detailFooter": "_7D6uKa_detailFooter",
			"detailHeader": "_7D6uKa_detailHeader",
			"detailMeta": "_7D6uKa_detailMeta",
			"detailSeat": "_7D6uKa_detailSeat",
			"detailSection": "_7D6uKa_detailSection",
			"detailStamp": "_7D6uKa_detailStamp",
			"detailText": "_7D6uKa_detailText",
			"detailTitle": "_7D6uKa_detailTitle",
			"disclosureChevron": "_7D6uKa_disclosureChevron",
			"dshTbBackdropIn": "_7D6uKa_dshTbBackdropIn",
			"dshTbBackdropOut": "_7D6uKa_dshTbBackdropOut",
			"dshTbFadeIn": "_7D6uKa_dshTbFadeIn",
			"dshTbFadeOut": "_7D6uKa_dshTbFadeOut",
			"dshTbRowsIn": "_7D6uKa_dshTbRowsIn",
			"dshTbRowsOut": "_7D6uKa_dshTbRowsOut",
			"dshTbSpin": "_7D6uKa_dshTbSpin",
			"dshTbSurfaceIn": "_7D6uKa_dshTbSurfaceIn",
			"dshTbSurfaceOut": "_7D6uKa_dshTbSurfaceOut",
			"executionBadge": "_7D6uKa_executionBadge",
			"executionDisclosure": "_7D6uKa_executionDisclosure",
			"executionError": "_7D6uKa_executionError",
			"executionExtra": "_7D6uKa_executionExtra",
			"executionList": "_7D6uKa_executionList",
			"executionLog": "_7D6uKa_executionLog",
			"executionRow": "_7D6uKa_executionRow",
			"executionRowEvidence": "_7D6uKa_executionRowEvidence",
			"executionRowHead": "_7D6uKa_executionRowHead",
			"executionSession": "_7D6uKa_executionSession",
			"executionTimes": "_7D6uKa_executionTimes",
			"field": "_7D6uKa_field",
			"fieldHint": "_7D6uKa_fieldHint",
			"fieldLabel": "_7D6uKa_fieldLabel",
			"formError": "_7D6uKa_formError",
			"formSection": "_7D6uKa_formSection",
			"formSectionBody": "_7D6uKa_formSectionBody",
			"formSectionChevron": "_7D6uKa_formSectionChevron",
			"formSectionHeader": "_7D6uKa_formSectionHeader",
			"formSectionSummary": "_7D6uKa_formSectionSummary",
			"formSectionTitle": "_7D6uKa_formSectionTitle",
			"ghostButton": "_7D6uKa_ghostButton",
			"helpButton": "_7D6uKa_helpButton",
			"helpTip": "_7D6uKa_helpTip",
			"helpTipWrap": "_7D6uKa_helpTipWrap",
			"iconButton": "_7D6uKa_iconButton",
			"input": "_7D6uKa_input",
			"linkButton": "_7D6uKa_linkButton",
			"menuChevron": "_7D6uKa_menuChevron",
			"menuItem": "_7D6uKa_menuItem",
			"menuPanel": "_7D6uKa_menuPanel",
			"menuRoot": "_7D6uKa_menuRoot",
			"modal": "_7D6uKa_modal",
			"modalBackdrop": "_7D6uKa_modalBackdrop",
			"modalBody": "_7D6uKa_modalBody",
			"modalFooter": "_7D6uKa_modalFooter",
			"modalHeader": "_7D6uKa_modalHeader",
			"modalTitle": "_7D6uKa_modalTitle",
			"pickList": "_7D6uKa_pickList",
			"pickRow": "_7D6uKa_pickRow",
			"pickTitle": "_7D6uKa_pickTitle",
			"primaryButton": "_7D6uKa_primaryButton",
			"projectDialog": "_7D6uKa_projectDialog",
			"projectDialogActions": "_7D6uKa_projectDialogActions",
			"projectFilter": "_7D6uKa_projectFilter",
			"projectFilterLabel": "_7D6uKa_projectFilterLabel",
			"promptBlock": "_7D6uKa_promptBlock",
			"referenceList": "_7D6uKa_referenceList",
			"referenceRow": "_7D6uKa_referenceRow",
			"scheduleInput": "_7D6uKa_scheduleInput",
			"scheduleInputInvalid": "_7D6uKa_scheduleInputInvalid",
			"scheduleMeta": "_7D6uKa_scheduleMeta",
			"schedulePreset": "_7D6uKa_schedulePreset",
			"scheduleRow": "_7D6uKa_scheduleRow",
			"scheduleToggle": "_7D6uKa_scheduleToggle",
			"scheduleZone": "_7D6uKa_scheduleZone",
			"search": "_7D6uKa_search",
			"select": "_7D6uKa_select",
			"sourceGroup": "_7D6uKa_sourceGroup",
			"sourceGroupHeader": "_7D6uKa_sourceGroupHeader",
			"sourceGroupLabel": "_7D6uKa_sourceGroupLabel",
			"statusBadge": "_7D6uKa_statusBadge",
			"statusDot": "_7D6uKa_statusDot",
			"subtaskAddRow": "_7D6uKa_subtaskAddRow",
			"subtaskList": "_7D6uKa_subtaskList",
			"subtaskRow": "_7D6uKa_subtaskRow",
			"tagAddButton": "_7D6uKa_tagAddButton",
			"tagChip": "_7D6uKa_tagChip",
			"tagCleanup": "_7D6uKa_tagCleanup",
			"tagCleanupInput": "_7D6uKa_tagCleanupInput",
			"tagCleanupNotice": "_7D6uKa_tagCleanupNotice",
			"tagFilter": "_7D6uKa_tagFilter",
			"tagFilterLabel": "_7D6uKa_tagFilterLabel",
			"tagManageCount": "_7D6uKa_tagManageCount",
			"tagManageInput": "_7D6uKa_tagManageInput",
			"tagManageList": "_7D6uKa_tagManageList",
			"tagManageMerge": "_7D6uKa_tagManageMerge",
			"tagManageName": "_7D6uKa_tagManageName",
			"tagManageRow": "_7D6uKa_tagManageRow",
			"tagRow": "_7D6uKa_tagRow",
			"task-board-view": "_7D6uKa_task-board-view"
		};
		//#endregion
		//#region src/client/board/icons.tsx
		/** Stroke geometry shared by every board glyph. */
		const GLYPH = {
			viewBox: "0 0 16 16",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: 1.3,
			strokeLinecap: "round",
			strokeLinejoin: "round",
			"aria-hidden": true
		};
		/** Render one board glyph through the shared stroke recipe. */
		function Glyph({ size = 14, children }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				...GLYPH,
				width: size,
				height: size,
				children
			});
		}
		/** Leave the board: the back-to-chat chevron. */
		function IconChevronLeft(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M10 3.5 5.5 8 10 12.5" })
			});
		}
		/** Dismiss a transient surface. */
		function IconClose(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M4.5 4.5l7 7M11.5 4.5l-7 7" })
			});
		}
		/** Add: create a task, a label row, or a subtask. */
		function IconPlus(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 3.5v9M3.5 8h9" })
			});
		}
		/** Open the execution's session transcript. */
		function IconSession(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: "2.2",
					y: "3.2",
					width: "11.6",
					height: "9.6",
					rx: "1.6"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M5.3 6.6l1.9 1.7-1.9 1.7M8.8 10h2.4" })]
			});
		}
		/** Switch a column to single-line cards. */
		function IconCompactRows(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Glyph, {
				...props,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M3 4.5h10M3 8h10M3 11.5h10" })
			});
		}
		/** Switch a column back to full cards. */
		function IconExpandRows(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: "2.6",
					y: "2.6",
					width: "10.8",
					height: "4.4",
					rx: "1.2"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: "2.6",
					y: "9",
					width: "10.8",
					height: "4.4",
					rx: "1.2"
				})]
			});
		}
		/** A scheduled run: the recurrence mark on a card. */
		function IconClock(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(Glyph, {
				...props,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
					cx: "8",
					cy: "8",
					r: "5.4"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M8 5.2V8l2 1.4" })]
			});
		}
		//#endregion
		//#region src/client/schedule-presets.ts
		/** Common scheduled-run presets (cron → locale label). */
		const SCHEDULE_PRESETS = [
			{
				cron: "0 9 * * *",
				label: "detail.schedule.preset.daily9"
			},
			{
				cron: "0 * * * *",
				label: "detail.schedule.preset.hourly"
			},
			{
				cron: "*/10 * * * *",
				label: "detail.schedule.preset.tenMin"
			},
			{
				cron: "0 9 * * 1",
				label: "detail.schedule.preset.weeklyMon9"
			}
		];
		//#endregion
		//#region src/client/schedule-zone.ts
		/**
		* Shared scheduling helpers for the board's schedule editors (the new-task
		* dialog and the task detail panel): the time-zone picker inventory, the
		* relative next-run wording, and the combined absolute + relative label.
		*
		* Everything here is browser-side presentation built on the same pure engine
		* the Host schedules with (`core/schedule.ts`), so the preview a user sees is
		* computed by the code that will actually arm the rule.
		*/
		/**
		* The runtime's zone inventory, read once. `Intl.supportedValuesOf` is not
		* available in every engine, so a missing inventory degrades to `UTC` rather
		* than offering a list that cannot resolve.
		*
		* The inventory is deliberately NOT truncated. A capped list silently omits
		* whole regions, and because a `<select>` whose value matches no option falls
		* back to its first option, an omitted zone would make the control show — and
		* then save — a different zone than the rule actually stores.
		*/
		let inventoryCache;
		function zoneInventory() {
			if (inventoryCache !== void 0) return inventoryCache;
			let inventory = [];
			try {
				inventory = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
			} catch {
				inventory = [];
			}
			inventoryCache = inventory.length > 0 ? inventory : ["UTC"];
			return inventoryCache;
		}
		/**
		* Zones offered by the picker: the Host zone first (the default, and the entry
		* a rule with no stored zone follows), then the runtime's own inventory.
		*
		* The Host entry is always present, even before the Host snapshot reports a
		* zone: it is the entry that stores no zone, so dropping it would leave a rule
		* unable to express "follow the Host" and would let the control silently
		* display an unrelated zone.
		*
		* A stored zone the inventory does not list (a rule written on another machine
		* or under a different ICU build) is appended, so opening the editor can never
		* silently rewrite the rule's zone.
		* @param hostTimeZone - zone the Host reported for this deployment, when known.
		* @param storedTimeZone - zone the edited rule already stores, when any.
		* @returns the de-duplicated choice list.
		*/
		function zoneChoices(hostTimeZone, storedTimeZone) {
			const host = hostTimeZone !== void 0 && isValidTimeZone(hostTimeZone) ? hostTimeZone : void 0;
			const choices = [];
			const seen = /* @__PURE__ */ new Set();
			choices.push({
				id: "",
				label: host === void 0 ? t("detail.schedule.timeZoneHostUnknown") : t("detail.schedule.timeZoneHost", { timeZone: host })
			});
			if (host !== void 0) seen.add(host);
			for (const zone of zoneInventory()) {
				if (seen.has(zone) || !isValidTimeZone(zone)) continue;
				seen.add(zone);
				choices.push({
					id: zone,
					label: zone
				});
			}
			if (storedTimeZone !== void 0 && !seen.has(storedTimeZone) && isValidTimeZone(storedTimeZone)) choices.push({
				id: storedTimeZone,
				label: storedTimeZone
			});
			return choices;
		}
		/** Compact duration parts, largest unit first, with at most two units kept. */
		function durationParts(ms) {
			const total = Math.max(0, Math.floor(ms / 1e3));
			const days = Math.floor(total / 86400);
			const hours = Math.floor(total % 86400 / 3600);
			const minutes = Math.floor(total % 3600 / 60);
			const seconds = total % 60;
			const parts = [];
			if (days > 0) parts.push(t("detail.schedule.duration.days", { count: String(days) }));
			if (hours > 0) parts.push(t("detail.schedule.duration.hours", { count: String(hours) }));
			if (minutes > 0) parts.push(t("detail.schedule.duration.minutes", { count: String(minutes) }));
			if (parts.length < 2 && (seconds > 0 || parts.length === 0)) parts.push(t("detail.schedule.duration.seconds", { count: String(seconds) }));
			return parts.slice(0, 2).join(" ");
		}
		/**
		* The relative half of a next-run label: how far away the instant is, or how
		* far past it the board is running. `now` is passed in rather than sampled so
		* callers can share one clock reading across a row, and tests stay
		* deterministic.
		* @param targetMs - the instant being described.
		* @param now - the reference instant.
		* @returns localized relative wording.
		*/
		function relativeTimeLabel(targetMs, now) {
			const delta = targetMs - now;
			if (delta < 0) return t("detail.schedule.nextRunOverdue", { duration: durationParts(-delta) });
			return `${durationParts(delta)}`;
		}
		/** Zero-pad a calendar/clock field for a `datetime-local` value. */
		function pad(value) {
			return String(value).padStart(2, "0");
		}
		/**
		* The `datetime-local` input value for an instant, read in an explicit zone:
		* `YYYY-MM-DDTHH:mm`. Uses the shared engine's zone reader, so the editor
		* shows the same wall clock the Host schedules by.
		* @param epochMs - the instant to render.
		* @param timeZone - zone to read it in; absent uses the Host zone.
		* @returns the input value.
		*/
		function zonedInputValue(epochMs, timeZone) {
			const parts = partsInZone(usableZone(timeZone), epochMs);
			return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
		}
		/**
		* Parse a `datetime-local` input value back to an instant, read in an explicit
		* zone. Returns undefined when the text is not a whole calendar wall clock or
		* names one the zone skips (a spring-forward gap), so the editor can refuse an
		* unusable instant instead of silently moving it.
		* @param value - the input text.
		* @param timeZone - zone to interpret it in; absent uses the Host zone.
		* @returns the instant, or undefined when it is not a usable wall clock.
		*/
		function parseZonedInput(value, timeZone) {
			const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.trim());
			if (match === null) return void 0;
			const [year, month, day, hour, minute] = match.slice(1).map(Number);
			if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return void 0;
			return zonedEpoch(usableZone(timeZone), year, month, day, hour, minute);
		}
		/**
		* The default instant a new one-shot editor opens on: the next whole hour,
		* rendered in the zone the rule will be read in.
		* @param now - reference instant.
		* @param timeZone - zone the rule is read in.
		* @returns the input value for a near-future default.
		*/
		function defaultZonedInputValue(now, timeZone) {
			return zonedInputValue(Math.ceil(now / 36e5) * 36e5, timeZone);
		}
		/** The zone the input helpers resolve against: an explicit resolved zone, or the Host zone. */
		function usableZone(timeZone) {
			return timeZone !== void 0 && isValidTimeZone(timeZone) ? timeZone : resolveHostTimeZone();
		}
		/**
		* The editor's run-cap option for a stored cap: the two named presets, the
		* unlimited entry, or a custom value the editor shows in its own field.
		* @param maxRuns - the stored cap, when any.
		* @returns the select option value.
		*/
		function runCapOption(maxRuns) {
			if (maxRuns === void 0) return "unlimited";
			if (maxRuns === 1) return "1";
			if (maxRuns === 2) return "2";
			return "custom";
		}
		/** The locale key describing why a rule stopped or skipped an occurrence. */
		function stopReasonKey(reason) {
			return `detail.schedule.stop.${reason}`;
		}
		/**
		* The run-budget line: how many scheduled executions the Host opened and how
		* many remain. Derived from the counter and the cap rather than stored, so the
		* display cannot drift from the ledger.
		* @param rule - the schedule rule.
		* @returns localized wording.
		*/
		function budgetLabel(rule) {
			const budget = scheduleRunBudget(rule);
			const done = String(rule.runCount);
			if (budget === void 0) return t("detail.schedule.runsUnlimited", { done });
			const remaining = Math.max(budget - rule.runCount, 0);
			return `${t("detail.schedule.runs", {
				done,
				total: String(budget)
			})} · ${t("detail.schedule.remaining", { count: String(remaining) })}`;
		}
		/** The line describing a rule that stopped itself, or undefined while it may still fire. */
		function endedLabel(rule) {
			if (rule.endedReason === void 0) return void 0;
			return t("detail.schedule.ended", { reason: t(stopReasonKey(rule.endedReason)) });
		}
		/** The line describing the last skipped occurrence, or undefined when none. */
		function skippedLabel(rule) {
			if (rule.skippedReason === void 0) return void 0;
			return t("detail.schedule.skipped", { reason: t(stopReasonKey(rule.skippedReason)) });
		}
		/**
		* The full next-run label: the absolute wall clock in the schedule's own zone,
		* plus the relative distance in parentheses. Showing both matters because a
		* rule's zone can differ from the reader's, so the wall clock alone is
		* ambiguous and the distance alone loses the actual moment.
		* @param targetMs - the instant being described.
		* @param timeZone - zone to render the absolute half in.
		* @param formatAbsolute - formatter for the absolute half (keeps Intl caching in the caller).
		* @param now - the reference instant.
		* @param translate - translate function, bound so this module stays dependency-light.
		* @returns the combined label.
		*/
		function nextRunLabel(targetMs, timeZone, formatAbsolute, now) {
			return `${formatAbsolute(targetMs, timeZone)} (${relativeTimeLabel(targetMs, now)})`;
		}
		/**
		* Keep a surface mounted until its exit transition has run.
		*
		* `open=false` starts the exit leg immediately (the surface paints
		* `data-state="closing"`) and unmounts it one exit duration later. Re-opening
		* during the exit leg cancels the unmount, so a fast toggle never leaves a
		* half-faded surface behind.
		* @param open - the owner's mount request.
		* @param exitMs - exit duration; defaults to {@link OVERLAY_EXIT_MS}.
		* @returns the mount decision and the phase to paint.
		*/
		function usePresence(open, exitMs = 140) {
			const [presence, setPresence] = (0, react.useState)(() => ({
				mounted: open,
				phase: open ? "open" : "closing"
			}));
			(0, react.useEffect)(() => {
				if (open) {
					setPresence((current) => current.mounted && current.phase === "open" ? current : {
						mounted: true,
						phase: "open"
					});
					return;
				}
				setPresence((current) => current.mounted ? {
					mounted: true,
					phase: "closing"
				} : current);
				const timer = setTimeout(() => {
					setPresence({
						mounted: false,
						phase: "closing"
					});
				}, exitMs);
				return () => {
					clearTimeout(timer);
				};
			}, [open, exitMs]);
			return presence;
		}
		/** Tab-order selector of the elements a modal surface hands focus to. */
		const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex=\"-1\"])";
		/**
		* Open modal surfaces in mount order. Keyboard handling belongs to the last
		* entry only: the board nests modals (a confirm or an edit form above the task
		* detail), and without the stack one Escape press would close both layers.
		*/
		const MODAL_STACK = [];
		/** The surface that currently owns the keyboard, if any. */
		function topMostDialog() {
			return MODAL_STACK[MODAL_STACK.length - 1];
		}
		/**
		* Bind a modal surface's keyboard and focus contract.
		*
		* Focus enters the dialog on mount (its first focusable control, or the dialog
		* itself) and returns to the control that opened it on unmount. Tab wraps
		* inside the dialog, and Escape asks the owner to close — but only while the
		* surface is on its enter leg, so a repeat press during the exit cannot queue
		* a second close.
		* @param onClose - the owner's close request.
		* @param phase - the surface's current motion phase.
		* @returns the ref to attach and the backdrop press handler.
		*/
		function useDialog(onClose, phase) {
			const nodeRef = (0, react.useRef)(null);
			const openerRef = (0, react.useRef)(null);
			const [attached, setAttached] = (0, react.useState)(false);
			const closeRef = (0, react.useRef)(onClose);
			closeRef.current = onClose;
			const [token] = (0, react.useState)(() => Symbol("board-dialog"));
			/** Callback ref: records the node and triggers the initial focus pass. */
			const attach = (0, react.useCallback)((node) => {
				nodeRef.current = node;
				setAttached(node !== null);
			}, []);
			(0, react.useEffect)(() => {
				if (!attached) return;
				const opener = document.activeElement;
				openerRef.current = opener instanceof HTMLElement ? opener : null;
				const node = nodeRef.current;
				if (node === null) return;
				if (opener instanceof HTMLElement && node.contains(opener)) return;
				(node.querySelector("[data-dsh-autofocus]") ?? node).focus();
			}, [attached]);
			(0, react.useEffect)(() => {
				MODAL_STACK.push(token);
				return () => {
					const index = MODAL_STACK.indexOf(token);
					if (index >= 0) MODAL_STACK.splice(index, 1);
					const restore = openerRef.current;
					if (restore !== null && restore.isConnected) restore.focus();
				};
			}, [token]);
			(0, react.useEffect)(() => {
				const onKeyDown = (event) => {
					if (topMostDialog() !== token) return;
					if (event.key === "Escape") {
						if (phase === "closing") return;
						event.stopPropagation();
						closeRef.current();
						return;
					}
					if (event.key !== "Tab") return;
					const node = nodeRef.current;
					if (node === null) return;
					const focusable = Array.from(node.querySelectorAll(FOCUSABLE));
					if (focusable.length === 0) return;
					const first = focusable[0];
					const last = focusable[focusable.length - 1];
					const active = document.activeElement;
					if (event.shiftKey) {
						if (active === first || active === node) {
							event.preventDefault();
							last.focus();
						}
						return;
					}
					if (active === last) {
						event.preventDefault();
						first.focus();
					}
				};
				document.addEventListener("keydown", onKeyDown, true);
				return () => {
					document.removeEventListener("keydown", onKeyDown, true);
				};
			}, [phase, token]);
			return {
				attach,
				onMouseDown: (0, react.useCallback)((event) => {
					if (event.target === event.currentTarget) closeRef.current();
				}, [])
			};
		}
		//#endregion
		//#region src/client/board/TaskForm.tsx
		/**
		* Shared task-modal pieces: the overlay shell (backdrop, form, title, error,
		* footer) and the title/description/prompt field trio used by both the
		* NewTaskModal and the EditTaskModal. State stays in the owning modal; these
		* are controlled components.
		*/
		/** DOM id shared by the tag-name inputs and their datalist (one board at a time). */
		const TAG_NAME_LIST_ID = "dsh-task-board-tag-names";
		/** Modal overlay: closes on backdrop press, submits through the form. */
		function ModalShell({ ariaLabel, title, error, pending, submitLabel, onSubmit, onClose, secondaryAction, phase = "open", children }) {
			const dialog = useDialog(onClose, phase);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: board_module_css_default.modalBackdrop,
				"data-state": phase,
				onMouseDown: dialog.onMouseDown,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("form", {
					ref: dialog.attach,
					className: board_module_css_default.modal,
					role: "dialog",
					"aria-modal": "true",
					"aria-label": ariaLabel,
					tabIndex: -1,
					onSubmit: (event) => {
						event.preventDefault();
						onSubmit();
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: board_module_css_default.modalTitle,
							children: title
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: board_module_css_default.modalBody,
							children
						}),
						error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_module_css_default.formError,
							children: error
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("footer", {
							className: board_module_css_default.modalFooter,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.ghostButton,
									onClick: onClose,
									children: t("new.cancel")
								}),
								secondaryAction !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.ghostButton,
									disabled: pending,
									onClick: secondaryAction.onSubmit,
									children: secondaryAction.label
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "submit",
									className: board_module_css_default.primaryButton,
									disabled: pending,
									children: submitLabel
								})
							]
						})
					]
				})
			});
		}
		/**
		* One collapsible region of a task form (create/edit dialog UX): the form
		* groups its configuration into a few regions instead of stacking every field
		* in one long column, so a normal-sized dialog needs no scrollbar. A collapsed
		* region keeps a one-line summary of the values it holds, so nothing is hidden
		* without a trace; a region holding a blocking error is forced open by its
		* owner (forceOpen) rather than reporting the error out of sight.
		*
		* The body is the panel fold's body under another name: it enters and leaves on
		* the same animation pair, and `usePresence` keeps it mounted through the exit
		* leg so collapsing never snaps.
		*/
		function CollapsibleSection({ title, summary, defaultOpen = false, forceOpen = false, keepMounted = false, children }) {
			const [open, setOpen] = (0, react.useState)(defaultOpen);
			const [openedOnce, setOpenedOnce] = (0, react.useState)(defaultOpen || forceOpen);
			const panelId = (0, react.useId)();
			const expanded = forceOpen || open;
			if (expanded && !openedOnce) setOpenedOnce(true);
			const presence = usePresence(expanded);
			const rendered = presence.mounted || keepMounted && openedOnce;
			const fullLine = summary ?? "";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: board_module_css_default.formSection,
				"data-dsh-part": "form-section",
				"data-open": expanded ? "true" : void 0,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					className: board_module_css_default.formSectionHeader,
					"aria-expanded": expanded,
					"aria-controls": panelId,
					title: fullLine === "" ? void 0 : fullLine,
					onClick: () => {
						setOpen((value) => !value);
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.formSectionChevron,
							"aria-hidden": "true"
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.formSectionTitle,
							children: title
						}),
						!expanded && summary !== void 0 && summary !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.formSectionSummary,
							children: summary
						})
					]
				}), rendered && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: board_module_css_default.formSectionBody,
					id: panelId,
					"data-state": presence.mounted ? presence.phase : "closed",
					hidden: !presence.mounted,
					children
				})]
			});
		}
		/** Title + description + prompt fields shared by the new and edit task forms. */
		function TaskContentFields({ title, description, prompt, onTitleChange, onDescriptionChange, onPromptChange }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
					className: board_module_css_default.field,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: board_module_css_default.fieldLabel,
						children: t("new.title")
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
						className: board_module_css_default.input,
						value: title,
						autoFocus: true,
						placeholder: t("new.titlePlaceholder"),
						onChange: (event) => onTitleChange(event.target.value)
					})]
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
					className: board_module_css_default.field,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: board_module_css_default.fieldLabel,
						children: t("new.description")
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
						className: board_module_css_default.input,
						rows: 2,
						value: description,
						placeholder: t("new.descriptionPlaceholder"),
						onChange: (event) => onDescriptionChange(event.target.value)
					})]
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
					className: board_module_css_default.field,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: board_module_css_default.fieldLabel,
						children: t("new.prompt")
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
						className: board_module_css_default.input,
						rows: 4,
						value: prompt,
						placeholder: t("new.promptPlaceholder"),
						onChange: (event) => onPromptChange(event.target.value)
					})]
				})
			] });
		}
		/**
		* Task labels (issue #1521): one row per label holding the badge name and an
		* optional execution hint. The name inputs offer the labels already used on the
		* board through a datalist, and picking one adopts its hint when the row has
		* none — so a business line is defined once and reused by every later task.
		*/
		function TaskTagFields({ tags, knownTags, onChange }) {
			const update = (index, patch) => {
				onChange(tags.map((tag, position) => position === index ? {
					...tag,
					...patch
				} : tag));
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: board_module_css_default.field,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: board_module_css_default.fieldLabel,
						children: t("new.tags")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: board_module_css_default.fieldHint,
						children: t("new.tagsHint")
					}),
					tags.map((tag, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: board_module_css_default.tagRow,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: board_module_css_default.input,
								list: TAG_NAME_LIST_ID,
								value: tag.name,
								maxLength: 32,
								placeholder: t("new.tagNamePlaceholder"),
								"aria-label": t("new.tagName"),
								onChange: (event) => {
									const name = event.target.value;
									const known = knownTags.find((candidate) => candidate.name === name);
									const adoptsHint = known?.promptPrefix !== void 0 && (tag.promptPrefix ?? "").trim() === "";
									update(index, adoptsHint ? {
										name,
										promptPrefix: known.promptPrefix
									} : { name });
								}
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: board_module_css_default.input,
								value: tag.promptPrefix ?? "",
								maxLength: 200,
								placeholder: t("new.tagPromptPlaceholder"),
								"aria-label": t("new.tagPrompt"),
								onChange: (event) => {
									update(index, { promptPrefix: event.target.value });
								}
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: board_module_css_default.iconButton,
								"aria-label": t("new.tagRemove", { name: tag.name }),
								onClick: () => {
									onChange(tags.filter((_, position) => position !== index));
								},
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconClose, { size: 14 })
							})
						]
					}, index)),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("datalist", {
						id: TAG_NAME_LIST_ID,
						children: knownTags.map((tag) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", { value: tag.name }, tag.name))
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: board_module_css_default.ghostButton + " " + board_module_css_default.tagAddButton,
						disabled: tags.length >= 8,
						onClick: () => {
							onChange([...tags, { name: "" }]);
						},
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconPlus, { size: 14 }), t("new.tagAdd")]
					})
				]
			});
		}
		/**
		* Clean a tag list via normalizeTags: trim, drop blanks and duplicates, cap
		* lengths and count, so the wire always carries a valid tag list.
		*/
		function cleanTags(tags) {
			return normalizeTags(tags) ?? [];
		}
		//#endregion
		//#region src/core/degraded-reason.ts
		/**
		* The one degraded record naming `plugin`, or undefined when that row is not
		* degraded (or the payload does not come from the shell's own shape). A
		* plugin may appear once: the shell keys the ledger by package name and
		* refreshes the record on every new failure.
		* @param body - parsed JSON body of the health route.
		* @param plugin - the real plugin package name to look for.
		* @returns the degraded row, or undefined when the ledger does not name it.
		*/
		function degradedRowOf(body, plugin) {
			if (typeof body !== "object" || body === null) return void 0;
			const ledger = body;
			if (ledger.ok !== true || !Array.isArray(ledger.degraded)) return void 0;
			for (const entry of ledger.degraded) {
				if (typeof entry !== "object" || entry === null) continue;
				const record = entry;
				if (record.plugin !== plugin) continue;
				const stage = record.stage === "import" || record.stage === "shape" || record.stage === "start" ? record.stage : void 0;
				if (stage === void 0) continue;
				return {
					plugin,
					stage,
					reason: typeof record.reason === "string" ? record.reason : ""
				};
			}
		}
		/** The ledger owner pid a task-board lock reason names, when it names one. */
		const OWNED_BY_PROCESS_RE = /already owned by process\s+(\d+)/;
		/**
		* The marker the ledger appends when it could NOT confirm the recorded PID
		* belongs to the lock's real owner: the PID was reused by an unrelated process
		* after a crash, and the reason then carries the manual-removal step instead.
		* That reason must be rendered verbatim — telling the user to close "the other
		* DSH instance" would send them after a process that never touched the board.
		*/
		const UNCONFIRMED_OWNER_MARKER = "reused after a crash";
		/**
		* Extract the pid of the LIVE process a ledger-lock failure blames, when the
		* reason identifies one. The task board's lock refusal is the one degraded
		* reason that carries an owner the user can act on, so the panel renders the
		* pid in its own sentence and adds the guidance that actually applies.
		* @param reason - the shell's one-line failure reason.
		* @returns the confirmed owner pid, or undefined when the reason names none or
		*   warns that the PID may have been reused (its own text owns the recovery).
		*/
		function ledgerOwnerPid(reason) {
			if (reason.includes(UNCONFIRMED_OWNER_MARKER)) return void 0;
			const match = OWNED_BY_PROCESS_RE.exec(reason);
			if (match === null) return void 0;
			const pid = Number(match[1]);
			return Number.isSafeInteger(pid) && pid > 0 ? pid : void 0;
		}
		//#endregion
		//#region src/core/package-name.ts
		/**
		* npm identity of this plugin. The dsh-web-all degraded ledger is keyed by the
		* real plugin package name of a family row, and this plugin's browser half
		* must name its OWN row there to learn why its Host API is missing (issue
		* #1730): the served bundle cannot derive the name, because a family row
		* mounts the package from a versioned profile path. The host half spells the
		* same name in its single-mount guard (src/index.ts); the two move together.
		*/
		const TASK_BOARD_PACKAGE = "@linxin666/dsh-client-ui-task-board";
		//#endregion
		//#region src/protocol.ts
		const TASK_BOARD_API_PREFIX = "/api/task-board";
		/** Whether a decoded reply carries the three draft strings the form accepts. */
		function isTaskParseDraft(value) {
			if (typeof value !== "object" || value === null) return false;
			const record = value;
			return typeof record.title === "string" && typeof record.description === "string" && typeof record.prompt === "string";
		}
		//#endregion
		//#region src/client/host-api.ts
		/**
		* Client-side base for the board's routes: DOCUMENT-RELATIVE (issue #1707).
		*
		* The host registers `TASK_BOARD_API_PREFIX` root-absolute; the page is served
		* with `<base href="./">`, so the browser half must drop the leading slash or
		* a sub-path deployment escapes its entry directory. Derived from the shared
		* constant so host and client cannot drift.
		*/
		const CLIENT_API_PREFIX = TASK_BOARD_API_PREFIX.slice(1);
		const IMPORT_MARKER = "dsh.taskBoard.v2.hostImported";
		const SOURCE_KEY = "dsh.taskBoard.v2.sourceId";
		const IMPORT_REQUEST_KEY = "dsh.taskBoard.v2.importRequestId";
		const REQUEST_TIMEOUT_MS = 15e3;
		/** An upload moves real bytes, so it gets a wider budget than a JSON call. */
		const UPLOAD_TIMEOUT_MS = 12e4;
		/** Re-notify the panel at most this often while the event stream stays broken. */
		const STREAM_ERROR_NOTIFY_MS = 15e3;
		/** Mirrors the Host's own parse budget; only used to phrase the timeout. */
		const TASK_PARSE_TIMEOUT_SECONDS = 45;
		/** Transport failure carrying a stable class next to its user-facing message. */
		var HostApiError = class extends Error {
			failure;
			status;
			constructor(failure, message, status) {
				super(message);
				this.failure = failure;
				this.status = status;
				this.name = "HostApiError";
			}
		};
		/**
		* Same-origin family health route served by the dsh-web-all shell: the
		* degraded ledger, in which a family row that failed during apply appears WITH
		* its reason. DOCUMENT-RELATIVE for the same reason as the board's own routes
		* (issue #1707). A 404 here means the family shell is absent or older than the
		* route, which is not itself a failure of the board.
		*/
		const FAMILY_DEGRADED_ROUTE = "api/dsh-web-all/degraded";
		/** Health-route ceiling: an unresponsive family shell must not hold the board's first paint. */
		const DEGRADED_LOOKUP_TIMEOUT_MS = 2e3;
		/**
		* The failure text for a row this browser knows failed during start.
		*
		* A ledger lock is the one class with an owner the user can act on, so its
		* reason is unpacked into the pid plus what to do about it; every other
		* degraded row is reported with the shell's own reason verbatim. The raw
		* reason rides along either way, because it is the only text that names the
		* lock file or the recovery step when the pid is not the whole story.
		* @param reason - the shell's one-line failure reason (never empty).
		*/
		function degradedFailureMessage(reason) {
			const pid = ledgerOwnerPid(reason);
			if (pid === void 0) return {
				failure: "degraded",
				message: t("board.hostError.degraded", { detail: reason })
			};
			return {
				failure: "ledger-locked",
				message: t("board.hostError.ledgerLocked", {
					pid: String(pid),
					detail: reason
				})
			};
		}
		/**
		* The degraded record the family shell holds for THIS board, or undefined when
		* the row is healthy, the shell is absent, or the answer is unusable. The
		* lookup is best-effort by contract: any uncertainty keeps the caller's own
		* failure text instead of replacing it with a weaker one.
		* @param fetchImpl - fetch implementation (injected for tests).
		* @returns the ledger's reason for this row, or undefined when it names none.
		*/
		async function fetchDegradedReason(fetchImpl) {
			const controller = new AbortController();
			const timer = globalThis.setTimeout(() => {
				controller.abort();
			}, DEGRADED_LOOKUP_TIMEOUT_MS);
			try {
				const response = await fetchImpl(FAMILY_DEGRADED_ROUTE, {
					signal: controller.signal,
					headers: { accept: "application/json" },
					cache: "no-store"
				});
				if (!response.ok) return void 0;
				return degradedRowOf(await response.json(), TASK_BOARD_PACKAGE)?.reason;
			} catch {
				return;
			} finally {
				globalThis.clearTimeout(timer);
			}
		}
		/**
		* Name the real reason this board's routes are missing (issue #1730).
		*
		* The core webserver answers an unmounted route with a bare 404, which cannot
		* distinguish "this deployment never loaded the plugin" from "this row
		* degraded during start" — a second DSH process holding `ledger-v2.lock` is
		* the case that matters, because the panel's advice ("restart the service")
		* is then false: the lock belongs to the other process, and restarting cannot
		* win it. The family health route knows the difference, so the 404 is
		* disambiguated there before anything is shown.
		* @param fallback - copy for the plain "routes are not there" failure, which
		*   is route-specific (the board's state route and the AI-parse route phrase
		*   their own absence); it is also what is shown when the ledger names nothing.
		* @param fetchImpl - fetch implementation (injected for tests).
		* @returns the HostApiError to throw for a missing board route.
		*/
		async function missingRouteFailure(fallback = t("board.hostError.notMounted"), fetchImpl = fetch) {
			const absent = () => new HostApiError("not-mounted", fallback, 404);
			const reason = await fetchDegradedReason(fetchImpl);
			if (reason === void 0 || reason === "") return absent();
			const described = degradedFailureMessage(reason);
			return new HostApiError(described.failure, described.message, 404);
		}
		function uuid() {
			return globalThis.crypto?.randomUUID?.() ?? `browser-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
		}
		/**
		* Read one Host response without ever handing a non-JSON body to JSON.parse:
		* the core webserver answers an unmounted `/api/*` path with the plain text
		* "not found", which used to surface as a JavaScript parse error in the panel.
		*/
		async function readJson(response) {
			const text = await response.text();
			let parsed;
			let readable = false;
			if (text.trim() !== "") try {
				parsed = JSON.parse(text);
				readable = true;
			} catch {
				readable = false;
			}
			const hostError = readable && typeof parsed === "object" && parsed !== null && typeof parsed.error === "string" ? parsed.error : void 0;
			if (response.ok) {
				if (!readable) throw new HostApiError("unexpected", t("board.hostError.unexpected", { status: String(response.status) }), response.status);
				return parsed;
			}
			if (hostError !== void 0) {
				if (hostError === "forbidden") throw new HostApiError("forbidden", t("board.hostError.forbidden"), response.status);
				if (response.status === 503 || /lock/i.test(hostError)) throw new HostApiError("locked", t("board.hostError.locked", { detail: hostError }), response.status);
				throw new HostApiError("rejected", hostError, response.status);
			}
			if (response.status === 404) throw await missingRouteFailure();
			if (response.status === 403) throw new HostApiError("forbidden", t("board.hostError.forbidden"), 403);
			if (response.status === 401) throw new HostApiError("unauthorized", t("board.hostError.unauthorized"), 401);
			throw new HostApiError("unexpected", t("board.hostError.unexpected", { status: String(response.status) }), response.status);
		}
		/**
		* The URL of one stored image. The board serves it only for an id a card of
		* this board references, so the URL is useless on its own.
		* @param attachmentId - the stored object's identifier.
		* @returns the document-relative URL of the image.
		*/
		function attachmentImageUrl(attachmentId) {
			return `${CLIENT_API_PREFIX}/attachments/image?id=${encodeURIComponent(attachmentId)}`;
		}
		var HttpTaskBoardHostTransport = class {
			storage;
			constructor(storage = globalThis.localStorage) {
				this.storage = storage;
			}
			async bootstrap(legacy) {
				const initial = await this.state();
				const ledgerId = initial.scheduler.ledgerId;
				if (legacy.length > 0 && ledgerId !== void 0 && this.storage?.getItem(IMPORT_MARKER) !== ledgerId) {
					let sourceId = this.storage?.getItem(SOURCE_KEY);
					if (sourceId === null || sourceId === void 0 || sourceId === "") {
						sourceId = uuid();
						this.storage?.setItem(SOURCE_KEY, sourceId);
					}
					let requestId = this.storage?.getItem(IMPORT_REQUEST_KEY);
					if (requestId === null || requestId === void 0 || requestId === "") {
						requestId = uuid();
						this.storage?.setItem(IMPORT_REQUEST_KEY, requestId);
					}
					const snapshot = await this.post(requestId, {
						kind: "import",
						sourceId,
						tasks: [...legacy]
					});
					this.storage?.setItem(IMPORT_MARKER, snapshot.scheduler.ledgerId ?? ledgerId);
					return snapshot;
				}
				return initial;
			}
			async state() {
				return await this.request(`${CLIENT_API_PREFIX}/state`, { cache: "no-store" });
			}
			async action(action, initiator) {
				return await this.post(uuid(), action, initiator);
			}
			async post(requestId, action, initiator) {
				const envelope = {
					requestId,
					action,
					...initiator === void 0 || initiator === "" ? {} : { initiator }
				};
				return await this.request(`${CLIENT_API_PREFIX}/action`, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(envelope)
				});
			}
			async request(url, init) {
				const controller = new AbortController();
				const timeout = globalThis.setTimeout(() => {
					controller.abort();
				}, REQUEST_TIMEOUT_MS);
				try {
					return await readJson(await fetch(url, {
						...init,
						signal: controller.signal
					}));
				} catch (error) {
					if (error instanceof HostApiError) throw error;
					if (controller.signal.aborted) throw new HostApiError("timeout", t("board.hostError.timeout", { seconds: String(REQUEST_TIMEOUT_MS / 1e3) }));
					throw new HostApiError("unreachable", t("board.hostError.unreachable"));
				} finally {
					globalThis.clearTimeout(timeout);
				}
			}
			/**
			* Ask the Host to turn pasted text into task fields. The route answers a
			* typed failure (no model, timeout, unparseable reply) already phrased for
			* the form, so the UI never renders a raw status code (issue #1540).
			*/
			async parseDraft(request, signal) {
				let response;
				try {
					response = await fetch(`${CLIENT_API_PREFIX}/parse`, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify(request),
						...signal === void 0 ? {} : { signal }
					});
				} catch {
					throw new HostApiError("unreachable", t("board.hostError.unreachable"));
				}
				const text = await response.text();
				let parsed;
				let readable = false;
				if (text.trim() !== "") try {
					parsed = JSON.parse(text);
					readable = true;
				} catch {
					readable = false;
				}
				const record = readable && typeof parsed === "object" && parsed !== null ? parsed : void 0;
				if (response.ok) {
					if (record !== void 0 && isTaskParseDraft(record.draft)) return record.draft;
					throw new HostApiError("unexpected", t("new.aiParseFailed", { error: t("board.hostError.unexpected", { status: String(response.status) }) }), response.status);
				}
				if (response.status === 404) throw await missingRouteFailure(t("new.aiParseUnavailable"));
				if (response.status === 403) throw new HostApiError("forbidden", t("board.hostError.forbidden"), 403);
				if (response.status === 401) throw new HostApiError("unauthorized", t("board.hostError.unauthorized"), 401);
				const code = typeof record?.code === "string" ? record.code : void 0;
				if (code === "no-model") throw new HostApiError("rejected", t("new.aiParseNoModel"), response.status);
				if (code === "timeout") throw new HostApiError("timeout", t("new.aiParseTimeout", { seconds: String(TASK_PARSE_TIMEOUT_SECONDS) }), response.status);
				throw new HostApiError("rejected", t("new.aiParseFailed", { error: typeof record?.error === "string" && record.error !== "" ? record.error : String(response.status) }), response.status);
			}
			/**
			* Upload one attachment into the Host's attachment storage.
			*
			* The bytes travel as the raw request body: the Host measures the ACTUAL
			* stream, publishes the object and answers with the host-computed metadata
			* (size, type and digest) that the card will record.
			* @param file - the picked file.
			* @param kind - whether the file is stored as an image or verbatim.
			* @returns the metadata the Host computed for the stored object.
			*/
			async uploadAttachment(file, kind) {
				const controller = new AbortController();
				const timer = globalThis.setTimeout(() => {
					controller.abort();
				}, UPLOAD_TIMEOUT_MS);
				try {
					const query = new URLSearchParams({
						kind,
						name: file.name,
						mediaType: file.type
					});
					const response = await fetch(`${CLIENT_API_PREFIX}/attachments/upload?${query.toString()}`, {
						method: "POST",
						headers: { "content-type": "application/octet-stream" },
						body: file,
						signal: controller.signal
					});
					const text = await response.text();
					let parsed;
					try {
						parsed = JSON.parse(text);
					} catch {
						parsed = void 0;
					}
					const record = parsed;
					if (response.ok) {
						if (record !== void 0 && isTaskAttachment(record.attachment)) return record.attachment;
						throw new HostApiError("unexpected", t("board.hostError.unexpected", { status: String(response.status) }), response.status);
					}
					throw new HostApiError("rejected", typeof record?.error === "string" && record.error !== "" ? record.error : String(response.status), response.status);
				} catch (error) {
					if (error instanceof HostApiError) throw error;
					if (controller.signal.aborted) throw new HostApiError("timeout", t("board.hostError.timeout", { seconds: String(UPLOAD_TIMEOUT_MS / 1e3) }));
					throw new HostApiError("unreachable", t("board.hostError.unreachable"));
				} finally {
					globalThis.clearTimeout(timer);
				}
			}
			subscribe(listener) {
				const events = new EventSource(`${CLIENT_API_PREFIX}/events`);
				let lastStreamErrorNotify = 0;
				events.onmessage = (message) => {
					try {
						const parsed = JSON.parse(message.data);
						if (parsed === null || typeof parsed !== "object" || typeof parsed.revision !== "number") throw new Error("invalid event frame");
						listener(parsed);
					} catch {
						listener();
					}
				};
				events.onopen = () => {
					listener();
				};
				events.onerror = () => {
					const now = Date.now();
					if (now - lastStreamErrorNotify < STREAM_ERROR_NOTIFY_MS) return;
					lastStreamErrorNotify = now;
					listener();
				};
				const onVisible = () => {
					if (document.visibilityState === "visible") listener();
				};
				document.addEventListener("visibilitychange", onVisible);
				return () => {
					document.removeEventListener("visibilitychange", onVisible);
					events.close();
				};
			}
		};
		//#endregion
		//#region src/client/board/AttachmentField.tsx
		/**
		* The attachment field of the create and edit forms.
		*
		* A file the user picks is STAGED locally first: the form shows a preview,
		* the name and the size, and nothing leaves the browser until the card is
		* saved. The upload therefore happens on save, not on selection — a card the
		* user abandons never leaves a stored object behind.
		*
		* Three input modes are supported: drag and drop, paste, and the file picker.
		* All three end in the same staged list.
		*/
		/** The board's own limits, used when the deployment publishes none. */
		const DEFAULT_ATTACHMENT_LIMITS = {
			maxAttachments: 8,
			maxBytes: TASK_ATTACHMENT_MAX_BYTES,
			maxTotalBytes: TASK_ATTACHMENT_TOTAL_MAX_BYTES,
			maxImages: 8,
			maxImageBytes: TASK_ATTACHMENT_MAX_BYTES,
			maxMessageImageBytes: TASK_ATTACHMENT_TOTAL_MAX_BYTES
		};
		/** A human-readable byte size. */
		function formatAttachmentBytes(bytes) {
			if (bytes < 1024) return `${bytes} B`;
			if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
			return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
		}
		/**
		* Whether a picked file is uploaded as an image.
		*
		* Only the raster types the official image path accepts are images; every
		* other file is stored verbatim.
		*/
		function attachmentKindOf(file) {
			const type = file.type.toLowerCase();
			return TASK_ATTACHMENT_IMAGE_MEDIA_TYPES.includes(type) ? "image" : "file";
		}
		/** The byte total of a selection: the stored attachments plus the staged files. */
		function totalBytesOf(selection) {
			return selection.persisted.reduce((sum, attachment) => sum + attachment.bytes, 0) + selection.staged.reduce((sum, staged) => sum + staged.bytes, 0);
		}
		/** The byte total of the IMAGES of a selection. */
		function imageBytesOf(selection) {
			return selection.persisted.filter((attachment) => attachment.kind === "image").reduce((sum, attachment) => sum + attachment.bytes, 0) + selection.staged.filter((staged) => staged.kind === "image").reduce((sum, staged) => sum + staged.bytes, 0);
		}
		/** The number of IMAGES of a selection. */
		function imageCountOf(selection) {
			return selection.persisted.filter((attachment) => attachment.kind === "image").length + selection.staged.filter((staged) => staged.kind === "image").length;
		}
		/**
		* The staged files the form already holds.
		*
		* The identity is the File OBJECT, never its metadata: two different files can
		* share a name, a size, a type and a modification time, and inferring byte
		* identity from those four would silently discard one of them. The form
		* therefore stages every distinct File it is handed.
		*
		* The content identity that actually matters — the storage identifier the Host
		* answers with — is applied AFTER the upload, where it is authoritative
		* (see the core dedupe). The only case the form skips is the very same File
		* object handed over twice, which is the same row twice.
		*/
		function stagedFileSet(staged) {
			return new Set(staged.map((entry) => entry.file));
		}
		/**
		* The attachment field of a card form.
		*
		* The component owns the local staging only: the selection it reports is what
		* the card will carry, and the parent uploads the staged files on save.
		*/
		function AttachmentField({ selection, onChange, limits, disabled = false, lockedHint, onError }) {
			const effective = limits ?? DEFAULT_ATTACHMENT_LIMITS;
			const inputRef = (0, react.useRef)(null);
			const objectUrls = (0, react.useRef)([]);
			const counter = (0, react.useRef)(0);
			const [dragging, setDragging] = (0, react.useState)(false);
			(0, react.useEffect)(() => () => {
				for (const url of objectUrls.current) URL.revokeObjectURL(url);
				objectUrls.current = [];
			}, []);
			const addFiles = (files) => {
				if (disabled || files.length === 0) return;
				const staged = [...selection.staged];
				const seen = stagedFileSet(staged);
				let total = totalBytesOf(selection);
				let imageBytes = imageBytesOf(selection);
				let imageCount = imageCountOf(selection);
				let added = 0;
				for (const file of files) {
					if (seen.has(file)) continue;
					if (selection.persisted.length + staged.length >= effective.maxAttachments) {
						onError?.(t("new.attachments.limitCount", { count: String(effective.maxAttachments) }));
						break;
					}
					const kind = attachmentKindOf(file);
					const limit = kind === "image" ? Math.min(effective.maxBytes, effective.maxImageBytes ?? effective.maxBytes) : effective.maxBytes;
					if (file.size > limit) {
						onError?.(t("new.attachments.limitSize", {
							name: file.name,
							size: formatAttachmentBytes(limit)
						}));
						continue;
					}
					if (total + file.size > effective.maxTotalBytes) {
						onError?.(t("new.attachments.limitTotal", { size: formatAttachmentBytes(effective.maxTotalBytes) }));
						break;
					}
					if (kind === "image") {
						if (imageCount + 1 > effective.maxImages) {
							onError?.(t("new.attachments.limitImages", { count: String(effective.maxImages) }));
							break;
						}
						if (imageBytes + file.size > effective.maxMessageImageBytes) {
							onError?.(t("new.attachments.limitImageBytes", { size: formatAttachmentBytes(effective.maxMessageImageBytes) }));
							break;
						}
					}
					const previewUrl = kind === "image" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : void 0;
					if (previewUrl !== void 0) objectUrls.current.push(previewUrl);
					counter.current += 1;
					seen.add(file);
					staged.push({
						id: `staged-${counter.current}`,
						file,
						kind,
						name: file.name,
						bytes: file.size,
						mediaType: file.type,
						...previewUrl === void 0 ? {} : { previewUrl }
					});
					total += file.size;
					if (kind === "image") {
						imageBytes += file.size;
						imageCount += 1;
					}
					added += 1;
				}
				if (added > 0) onChange({
					...selection,
					staged
				});
			};
			const removeStaged = (id) => {
				const target = selection.staged.find((staged) => staged.id === id);
				if (target?.previewUrl !== void 0) {
					URL.revokeObjectURL(target.previewUrl);
					objectUrls.current = objectUrls.current.filter((url) => url !== target.previewUrl);
				}
				onChange({
					...selection,
					staged: selection.staged.filter((staged) => staged.id !== id)
				});
			};
			const removePersisted = (attachmentId) => {
				onChange({
					...selection,
					persisted: selection.persisted.filter((attachment) => attachment.attachmentId !== attachmentId)
				});
			};
			const rows = [...selection.persisted.map((attachment) => ({
				key: attachment.attachmentId,
				attachment
			})), ...selection.staged.map((staged) => ({
				key: staged.id,
				staged
			}))];
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: board_module_css_default.field,
				"data-dsh-part": "form-section",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: board_module_css_default.fieldLabel,
						children: t("new.attachments")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: board_module_css_default.fieldHint,
						children: lockedHint ?? t("new.attachmentsHint")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: board_module_css_default.attachmentDrop,
						"data-state": dragging && !disabled ? "active" : void 0,
						"data-disabled": disabled ? "true" : void 0,
						tabIndex: disabled ? -1 : 0,
						"aria-disabled": disabled ? true : void 0,
						"aria-label": t("new.attachments.drop"),
						onKeyDown: (event) => {
							if (disabled) return;
							if (event.target !== event.currentTarget) return;
							if (event.key !== "Enter" && event.key !== " ") return;
							event.preventDefault();
							inputRef.current?.click();
						},
						onDragOver: (event) => {
							event.preventDefault();
							if (disabled) return;
							setDragging(true);
						},
						onDragLeave: () => {
							if (!disabled) setDragging(false);
						},
						onDrop: (event) => {
							event.preventDefault();
							setDragging(false);
							addFiles(Array.from(event.dataTransfer?.files ?? []));
						},
						onPaste: (event) => {
							const files = Array.from(event.clipboardData?.files ?? []);
							if (files.length === 0) return;
							event.preventDefault();
							addFiles(files);
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: board_module_css_default.attachmentDropHint,
								children: t("new.attachments.drop")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								ref: inputRef,
								type: "file",
								multiple: true,
								hidden: true,
								disabled,
								onChange: (event) => {
									addFiles(Array.from(event.target.files ?? []));
									event.target.value = "";
								}
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: board_module_css_default.ghostButton,
								disabled,
								onClick: () => {
									if (disabled) return;
									inputRef.current?.click();
								},
								children: t("new.attachments.pick")
							})
						]
					}),
					rows.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
						className: board_module_css_default.attachmentList,
						children: rows.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
							className: board_module_css_default.attachmentRow,
							children: [
								row.attachment !== void 0 && row.attachment.kind === "image" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
									className: board_module_css_default.attachmentThumb,
									src: attachmentImageUrl(row.attachment.attachmentId),
									alt: row.attachment.name
								}) : null,
								row.staged !== void 0 && row.staged.kind === "image" && row.staged.previewUrl !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
									className: board_module_css_default.attachmentThumb,
									src: row.staged.previewUrl,
									alt: row.staged.name
								}) : null,
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: board_module_css_default.attachmentName,
									children: [row.attachment?.name ?? row.staged?.name, /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: board_module_css_default.attachmentMeta,
										children: [
											" ",
											formatAttachmentBytes(row.attachment?.bytes ?? row.staged?.bytes ?? 0),
											row.staged?.pending === true ? ` · ${t("new.attachments.uploading")}` : "",
											row.staged?.error !== void 0 ? ` · ${row.staged.error}` : ""
										]
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.iconButton,
									disabled,
									"aria-label": t("new.attachments.remove", { name: row.attachment?.name ?? row.staged?.name ?? "" }),
									onClick: () => {
										if (row.attachment !== void 0) removePersisted(row.attachment.attachmentId);
										else if (row.staged !== void 0) removeStaged(row.staged.id);
									},
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconClose, { size: 14 })
								})
							]
						}, row.key))
					})
				]
			});
		}
		//#endregion
		//#region src/client/seats.tsx
		/**
		* The board's child seats, threaded from the slot registration that declares
		* them down to the components that consume them.
		*
		* The framework hands the declaring component a `renderSlot` binding; the board
		* wraps that binding in a React context so a provider's contribution can render
		* deep inside TaskDetail, the card, the settings card, or the create dialog
		* without those components knowing which providers exist.
		*
		* @module dsh-task-board/client/seats
		*/
		/** Nothing registered: every seat renders empty. */
		const EMPTY_TASK_BOARD_SEATS = {
			detailSection: () => null,
			settingsSection: () => null,
			cardDecoration: () => null,
			composeSection: () => null
		};
		/** Adapt one framework renderSlot binding to the board's seat interface. */
		function seatsFromRenderSlot(renderSlot) {
			if (renderSlot === void 0) return EMPTY_TASK_BOARD_SEATS;
			return {
				detailSection: (props) => renderSlot(TASK_BOARD_DETAIL_SECTION, props),
				settingsSection: (props) => renderSlot(TASK_BOARD_SETTINGS_SECTION, props),
				cardDecoration: (props) => renderSlot(TASK_BOARD_CARD_DECORATION, props),
				composeSection: (props) => renderSlot(TASK_BOARD_COMPOSE_SECTION, props)
			};
		}
		/**
		* Isolation for one seat whose providers render outside the framework's own
		* per-entry boundary: a provider that throws while rendering contributes
		* nothing here instead of taking the surface around the seat down with it.
		* Nothing is rendered in that case — the seat is optional, so its absence is
		* the honest state — and the failure is logged once for the provider's author.
		*/
		var TaskBoardSeatBoundary = class extends react.Component {
			state = { failed: false };
			static getDerivedStateFromError() {
				return { failed: true };
			}
			componentDidCatch(error) {
				console.error("[dsh-task-board] a provider seat failed to render", error);
			}
			render() {
				return this.state.failed ? null : this.props.children;
			}
		};
		const TaskBoardSeatsContext = (0, react.createContext)(EMPTY_TASK_BOARD_SEATS);
		/** Provider the board's registered components wrap their subtree in. */
		const TaskBoardSeatsProvider = TaskBoardSeatsContext.Provider;
		/** Read the current seat set (empty when no board registration is above). */
		function useTaskBoardSeats() {
			return (0, react.useContext)(TaskBoardSeatsContext);
		}
		//#endregion
		//#region src/client/board/card-view.ts
		/**
		* Card view model: the pure derivations a task card renders from its record.
		*
		* Everything here is a function of the task record (plus the clock and the
		* Host time zone for the recency groups), so the card stays a thin renderer and
		* every rule is unit-testable without mounting React. Nothing here writes the
		* record: the type prefix, the tone and the time label are presentation only.
		*
		* @module @linxin666/dsh-client-ui-task-board/client/board/card-view
		*/
		/** `[Bug]:` / `[Issue]` / a bracketed CJK word, at most 24 characters, optional colon. */
		const KIND_PREFIX = /^\[([^[\]\n]{1,24})\]\s*[:\uFF1A]?\s*/;
		/**
		* Split an issue-form style type prefix off a title. The prefix becomes a
		* badge, so the clamped title lines carry the text the reader scans for. A
		* title that is only a prefix keeps its full text.
		* @param summary - the plain-text title.
		* @returns the prefix (when present) and the remaining title text.
		*/
		function splitTitleKind(summary) {
			const match = KIND_PREFIX.exec(summary);
			if (match === null) return { text: summary };
			const kind = (match[1] ?? "").trim();
			const text = summary.slice(match[0].length).trim();
			if (kind === "" || text === "") return { text: summary };
			return {
				kind,
				text
			};
		}
		/**
		* Derive the card's execution outcome.
		* @param task - the task record.
		* @param archived - whether the card renders in the archive view.
		*/
		function cardOutcome(task, archived) {
			const latest = task.executions[task.executions.length - 1];
			if (latest === void 0) return { declared: false };
			if (hasOpenExecution(task)) return archived ? {
				latest,
				declared: false
			} : {
				tone: "running",
				latest,
				declared: false
			};
			const result = latest.result;
			if (archived || result === void 0) return {
				latest,
				declared: false
			};
			return {
				tone: result,
				latest,
				declared: task.status === "done" && result !== "succeeded" || task.status === "failed" && result === "succeeded"
			};
		}
		/** Locale key of the latest settled result shown before the run count. */
		const RESULT_KEY = {
			succeeded: "card.result.succeeded",
			failed: "card.result.failed",
			cancelled: "card.result.cancelled"
		};
		/**
		* Pick the time that tells cards in the same column apart. `updatedAt` moves
		* on every provider sync, so a column of synced cards would all read
		* "updated 4m"; each column instead shows the instant its cards differ by:
		* planning columns the creation time, an executing card its start, settled
		* columns the latest run's settlement, the archive the archive time.
		* @param task - the task record.
		* @param archived - whether the card renders in the archive view.
		*/
		function cardTimeline(task, archived) {
			if (archived && task.archivedAt !== void 0) return {
				key: "card.time.archived",
				at: task.archivedAt
			};
			const open = task.executions.find((execution) => execution.endedAt === void 0);
			if (open !== void 0) return {
				key: "card.time.started",
				at: open.startedAt
			};
			if (task.status === "done" || task.status === "failed") {
				const latest = task.executions[task.executions.length - 1];
				if (latest?.endedAt !== void 0) return {
					key: "card.time.settled",
					at: latest.endedAt
				};
				return {
					key: "card.time.updated",
					at: task.updatedAt
				};
			}
			if (task.status === "backlog" || task.status === "todo") return {
				key: "card.time.created",
				at: task.createdAt
			};
			return {
				key: "card.time.updated",
				at: task.updatedAt
			};
		}
		/** Group order, newest first. */
		const RECENCY_GROUPS = [
			"today",
			"week",
			"earlier"
		];
		/** Locale key of each recency group header. */
		const RECENCY_KEY = {
			today: "board.group.today",
			week: "board.group.week",
			earlier: "board.group.earlier"
		};
		const DAY_FORMATS = /* @__PURE__ */ new Map();
		/** Calendar day of an instant in a time zone (the browser zone when absent). */
		function dayKey(ms, timeZone) {
			const key = timeZone ?? "";
			let format = DAY_FORMATS.get(key);
			if (format === void 0) {
				try {
					format = new Intl.DateTimeFormat("en-CA", {
						year: "numeric",
						month: "2-digit",
						day: "2-digit",
						...timeZone === void 0 ? {} : { timeZone }
					});
				} catch {
					format = new Intl.DateTimeFormat("en-CA", {
						year: "numeric",
						month: "2-digit",
						day: "2-digit"
					});
				}
				DAY_FORMATS.set(key, format);
			}
			return format.format(new Date(ms));
		}
		const WEEK_MS = 10080 * 60 * 1e3;
		/**
		* Bucket an instant: the same Host calendar day as now, the last seven days, or
		* earlier.
		* @param at - the instant to bucket.
		* @param now - the current instant.
		* @param timeZone - Host IANA zone the calendar day is read in.
		*/
		function recencyGroup(at, now, timeZone) {
			if (dayKey(at, timeZone) === dayKey(now, timeZone)) return "today";
			if (now - at < WEEK_MS) return "week";
			return "earlier";
		}
		/**
		* Sort items newest first and split them into recency groups; empty groups are
		* omitted.
		* @param items - the items to group.
		* @param at - the instant each item is ordered and bucketed by.
		* @param now - the current instant.
		* @param timeZone - Host IANA zone.
		*/
		function groupByRecency(items, at, now, timeZone) {
			const sorted = [...items].sort((left, right) => at(right) - at(left));
			const buckets = /* @__PURE__ */ new Map();
			for (const item of sorted) {
				const group = recencyGroup(at(item), now, timeZone);
				const list = buckets.get(group) ?? [];
				list.push(item);
				buckets.set(group, list);
			}
			return RECENCY_GROUPS.filter((group) => buckets.has(group)).map((group) => ({
				group,
				items: buckets.get(group)
			}));
		}
		/** Columns that render compact by default: the long settled column. */
		const DEFAULT_COMPACT_COLUMNS = ["done"];
		/** Browser storage key of the per-column density choice. */
		const COMPACT_COLUMNS_KEY = "dsh.taskBoard.compactColumns.v1";
		const STATUSES = [
			"backlog",
			"todo",
			"running",
			"done",
			"failed"
		];
		/**
		* Read the columns the user set to compact. A missing, unreadable or malformed
		* value falls back to the default rather than failing the board.
		* @param storage - browser storage (absent outside a browser).
		*/
		function readCompactColumns(storage) {
			try {
				const raw = storage?.getItem(COMPACT_COLUMNS_KEY);
				if (raw === null || raw === void 0) return [...DEFAULT_COMPACT_COLUMNS];
				const parsed = JSON.parse(raw);
				if (!Array.isArray(parsed)) return [...DEFAULT_COMPACT_COLUMNS];
				return STATUSES.filter((status) => parsed.includes(status));
			} catch {
				return [...DEFAULT_COMPACT_COLUMNS];
			}
		}
		/**
		* Persist the compact columns; a storage failure (quota, privacy mode) only
		* loses the preference.
		* @param storage - browser storage (absent outside a browser).
		* @param columns - the compact columns.
		*/
		function writeCompactColumns(storage, columns) {
			try {
				storage?.setItem(COMPACT_COLUMNS_KEY, JSON.stringify(STATUSES.filter((status) => columns.includes(status))));
			} catch {}
		}
		//#endregion
		//#region ../../node_modules/.pnpm/marked@18.1.1/node_modules/marked/lib/marked.esm.js
		/**
		* marked v18.1.1 - a markdown parser
		* Copyright (c) 2018-2026, MarkedJS. (MIT License)
		* Copyright (c) 2011-2018, Christopher Jeffrey. (MIT License)
		* https://github.com/markedjs/marked
		*/
		/**
		* DO NOT EDIT THIS FILE
		* The code in this file is generated from files in ./src/
		*/
		function B() {
			return {
				async: !1,
				breaks: !1,
				extensions: null,
				gfm: !0,
				hooks: null,
				pedantic: !1,
				renderer: null,
				silent: !1,
				tokenizer: null,
				walkTokens: null
			};
		}
		var y = B();
		function V(a) {
			y = a;
		}
		var M = { exec: () => null };
		function D(a) {
			let e = [];
			return (t) => {
				let n = Math.max(0, Math.min(3, t - 1)), i = e[n];
				return i || (i = a(n), e[n] = i), i;
			};
		}
		function h(a, e = "") {
			let t = typeof a == "string" ? a : a.source, n = {
				replace: (i, r) => {
					let o = typeof r == "string" ? r : r.source;
					return o = o.replace(x.caret, "$1"), t = t.replace(i, o), n;
				},
				getRegex: () => new RegExp(t, e)
			};
			return n;
		}
		var ze = ((a = "") => {
			try {
				return !!new RegExp("(?<=1)(?<!1)" + a);
			} catch {
				return !1;
			}
		})();
		var x = {
			codeRemoveIndent: /^(?: {0,3}\t| {1,4})/gm,
			outputLinkReplace: /\\([\[\]])/g,
			indentCodeCompensation: /^(\s+)(?:```)/,
			beginningSpace: /^\s+/,
			endingHash: /#$/,
			startingSpaceChar: /^ /,
			endingSpaceChar: / $/,
			endingSpaceTabChar: /[ \t]$/,
			nonSpaceChar: /[^ ]/,
			newLineCharGlobal: /\n/g,
			tabCharGlobal: /\t/g,
			leadingSpaceTab: /^[ \t]+/,
			multipleSpaceGlobal: /\s+/g,
			blankLine: /^[ \t]*$/,
			doubleBlankLine: /\n[ \t]*\n[ \t]*$/,
			blockquoteStart: /^ {0,3}>/,
			blockquoteSetextReplace: /\n {0,3}((?:=+|-+) *)(?=\n|$)/g,
			blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm,
			listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g,
			listIsTask: /^\[[ xX]\] +\S/,
			listReplaceTask: /^\[[ xX]\] +/,
			listTaskCheckbox: /\[[ xX]\]/,
			anyLine: /\n.*\n/,
			hrefBrackets: /^<(.*)>$/,
			tableDelimiter: /[:|]/,
			tableAlignChars: /^\||\| *$/g,
			tableRowBlankLine: /\n[ \t]*$/,
			tableAlignRight: /^ *-+: *$/,
			tableAlignCenter: /^ *:-+: *$/,
			tableAlignLeft: /^ *:-+ *$/,
			startATag: /^<a /i,
			endATag: /^<\/a>/i,
			startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i,
			endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i,
			startAngleBracket: /^</,
			endAngleBracket: />$/,
			pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/,
			unicodeAlphaNumeric: /[\p{L}\p{N}]/u,
			numericCharacterReference: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/,
			numericCharacterReferenceOrAmpersand: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,
			escapeTest: /[&<>"']/,
			escapeReplace: /[&<>"']/g,
			escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,
			escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,
			caret: /(^|[^\[])\^/g,
			percentDecode: /%25/g,
			findPipe: /\|/g,
			splitPipe: / \|/,
			slashPipe: /\\\|/g,
			carriageReturn: /\r\n|\r/g,
			spaceLine: /^ +$/gm,
			notSpaceStart: /^\S*/,
			endingNewline: /\n$/,
			listItemRegex: (a) => new RegExp(`^( {0,3}${a})((?:[	 ][^\\n]*)?(?:\\n|$))`),
			nextBulletRegex: D((a) => new RegExp(`^ {0,${a}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)),
			hrRegex: D((a) => new RegExp(`^ {0,${a}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)),
			fencesBeginRegex: D((a) => new RegExp(`^ {0,${a}}(?:\`\`\`|~~~)`)),
			headingBeginRegex: D((a) => new RegExp(`^ {0,${a}}#`)),
			htmlBeginRegex: D((a) => new RegExp(`^ {0,${a}}(?:</?(?:${Q})(?: +|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`, "i")),
			blockquoteBeginRegex: D((a) => new RegExp(`^ {0,${a}}>`))
		};
		var Ee = /^(?:[ \t]*(?:\n|$))+/;
		var Me = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
		var Ce = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/;
		var N = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
		var Ie = /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/;
		var Y = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
		var fe = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/;
		var me = h(fe).replace(/bull/g, Y).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}(?:\s|$)/).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/\|table/g, "").getRegex();
		var Be = h(fe).replace(/bull/g, Y).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}(?:\s|$)/).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex();
		var ee = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
		var De = /^[^\n]+/;
		var te = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\])+/;
		var qe = h(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", te).replace("title", /(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex();
		var Ze = h(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, Y).getRegex();
		var Q = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
		var ne = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
		var ve = h("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", ne).replace("tag", Q).replace("attribute", / +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex();
		var xe = (a) => h(ee).replace("hr", N).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", a).replace("html", " {0,3}(?:</?(?:tag)(?: +|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", Q).getRegex();
		var He = xe(/ {0,3}(?:[*+-]|1[.)])[ \t]+[^ \t\n]/);
		var Ge = xe(/ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/);
		var re = {
			blockquote: h(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph", Ge).getRegex(),
			code: Me,
			def: qe,
			fences: Ce,
			heading: Ie,
			hr: N,
			html: ve,
			lheading: me,
			list: Ze,
			newline: Ee,
			paragraph: He,
			table: M,
			text: De
		};
		var de = h("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", N).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", " {0,3}(?:[*+-]|1[.)])[ \\t]").replace("html", " {0,3}(?:</?(?:tag)(?: +|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", Q).getRegex();
		var Qe = {
			...re,
			lheading: Be,
			table: de,
			paragraph: h(ee).replace("hr", N).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("table", de).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", " {0,3}(?:[*+-]|1[.)])[ \\t]+[^ \\t\\n]").replace("html", " {0,3}(?:</?(?:tag)(?: +|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", Q).getRegex()
		};
		var je = {
			...re,
			html: h(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment", ne).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),
			def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,
			heading: /^(#{1,6})(.*)(?:\n+|$)/,
			fences: M,
			lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,
			paragraph: h(ee).replace("hr", N).replace("heading", ` *#{1,6} *[^
]`).replace("lheading", me).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").getRegex()
		};
		var Fe = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
		var Ue = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
		var be = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
		var Ke = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
		var S = /[\p{P}\p{S}]/u;
		var q = /[\s\p{P}\p{S}]/u;
		var j = /[^\s\p{P}\p{S}]/u;
		var Xe = h(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, q).getRegex();
		var We = /[\p{Pi}\p{Ps}"']/u;
		var Re = /(?!~)[\p{P}\p{S}]/u;
		var Ve = /(?!~)[\s\p{P}\p{S}]/u;
		var Je = /(?:[^\s\p{P}\p{S}]|~)/u;
		var Ye = h(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", ze ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
		var Te = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
		var et = h(Te, "u").replace(/punct/g, S).getRegex();
		var tt = h(Te, "u").replace(/punct/g, Re).getRegex();
		var rt = h(/^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/, "u").replace(/openQuote/g, We).replace(/punct/g, S).getRegex();
		var Oe = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
		var st = h(Oe, "gu").replace(/notPunctSpace/g, j).replace(/punctSpace/g, q).replace(/punct/g, S).getRegex();
		var it = h(Oe, "gu").replace(/notPunctSpace/g, Je).replace(/punctSpace/g, Ve).replace(/punct/g, Re).getRegex();
		var at = h("^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)", "gu").replace(/notPunctSpace/g, j).replace(/punctSpace/g, q).replace(/punct/g, S).getRegex();
		var lt = h("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, j).replace(/punctSpace/g, q).replace(/punct/g, S).getRegex();
		var pt = h("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)", "gu").replace(/notPunctSpace/g, j).replace(/punctSpace/g, q).replace(/punct/g, S).getRegex();
		var ct = h(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, S).getRegex();
		var dt = h("^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)", "gu").replace(/notPunctSpace/g, j).replace(/punctSpace/g, q).replace(/punct/g, S).getRegex();
		var kt = h(/\\(punct)/, "gu").replace(/punct/g, S).getRegex();
		var gt = h(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, S).getRegex();
		var ft = h(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
		var mt = h(ne).replace("(?:-->|$)", "-->").getRegex();
		var xt = h("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", mt).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
		var we = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
		var K = h(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", we).getRegex();
		var bt = h(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", K).replace("href", /<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]+|(?=\))/).replace("title", /"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex();
		var Rt = h(/^!?\[(label)\]\[(ref)\]/).replace("label", K).replace("ref", te).getRegex();
		var Tt = h(/^!?\[(ref)\](?:\[\])?/).replace("ref", te).getRegex();
		var ke = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
		var Ot = h(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", we).getRegex();
		var wt = h("reflink|nolink(?!\\()", "g").replace("reflink", h(/^!?\[(label)\]\[(ref)\]/).replace("label", Ot).replace("ref", ke).getRegex()).replace("nolink", h(/^!?\[(ref)\](?:\[\])?/).replace("ref", ke).getRegex()).getRegex();
		var ge = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
		var yt = h(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, /[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex();
		var se = {
			_backpedal: M,
			anyPunctuation: kt,
			anyPunctuationOutsideCode: gt,
			autolink: ft,
			blockSkip: Ye,
			br: be,
			code: Ue,
			del: M,
			delLDelim: M,
			delRDelim: M,
			emStrongLDelim: et,
			emStrongRDelimAst: st,
			emStrongRDelimUnd: lt,
			escape: Fe,
			link: bt,
			nolink: Tt,
			punctuation: Xe,
			reflink: Rt,
			reflinkSearch: wt,
			tag: xt,
			text: Ke,
			url: M
		};
		var St = {
			...se,
			emStrongLDelim: rt,
			emStrongRDelimAst: at,
			emStrongRDelimUnd: pt,
			link: h(/^!?\[(label)\]\((.*?)\)/).replace("label", K).getRegex(),
			reflink: h(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", K).getRegex()
		};
		var J = {
			...se,
			emStrongRDelimAst: it,
			emStrongLDelim: tt,
			delLDelim: ct,
			delRDelim: dt,
			url: h(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", yt).replace("protocol", ge).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(),
			_backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,
			del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/,
			text: h(/^(?:[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace("protocol", ge).replace(/emailProtocol/g, /(?:mailto|xmpp):/).getRegex()
		};
		var _t = {
			...J,
			br: h(be).replace("{2,}", "*").getRegex(),
			text: h(J.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex()
		};
		var F = {
			normal: re,
			gfm: Qe,
			pedantic: je
		};
		var Z = {
			normal: se,
			gfm: J,
			breaks: _t,
			pedantic: St
		};
		var $t = {
			"&": "&amp;",
			"<": "&lt;",
			">": "&gt;",
			"\"": "&quot;",
			"'": "&#39;"
		};
		var Pe = (a) => $t[a];
		function w(a, e) {
			if (e) {
				if (x.escapeTest.test(a)) return a.replace(x.escapeReplace, Pe);
			} else if (x.escapeTestNoEncode.test(a)) return a.replace(x.escapeReplaceNoEncode, Pe);
			return a;
		}
		function ye(a) {
			return x.numericCharacterReference.test(a) ? a.replace(x.numericCharacterReferenceOrAmpersand, (e, t, n) => {
				if (t === void 0 && n === void 0) return "&amp;";
				let i = t === void 0 ? Number.parseInt(n, 16) : Number.parseInt(t, 10);
				return i === 0 || i > 1114111 || i >= 55296 && i <= 57343 ? "�" : i === 38 ? "&amp;" : String.fromCodePoint(i);
			}) : a;
		}
		function ie(a) {
			try {
				a = encodeURI(a).replace(x.percentDecode, "%");
			} catch {
				return null;
			}
			return a;
		}
		function oe(a, e) {
			let n = a.replace(x.findPipe, (r, o, s) => {
				let l = !1, u = o;
				for (; --u >= 0 && s[u] === "\\";) l = !l;
				return l ? "|" : " |";
			}).split(x.splitPipe), i = 0;
			if (n[0].trim() || n.shift(), n.length > 0 && !n.at(-1)?.trim() && n.pop(), e) if (n.length > e) n.splice(e);
			else for (; n.length < e;) n.push("");
			for (; i < n.length; i++) n[i] = n[i].trim().replace(x.slashPipe, "|");
			return n;
		}
		function A(a, e, t) {
			let n = a.length;
			if (n === 0) return "";
			let i = 0;
			for (; i < n;) {
				let r = a.charAt(n - i - 1);
				if (r === e && !t) i++;
				else if (r !== e && t) i++;
				else break;
			}
			return a.slice(0, n - i);
		}
		function ae(a) {
			let e = a.split(`
`), t = e.length - 1;
			for (; t >= 0 && x.blankLine.test(e[t]);) t--;
			return e.length - t <= 2 ? a : e.slice(0, t + 1).join(`
`);
		}
		function v(a) {
			return a.trim().toLowerCase().toUpperCase().toLowerCase();
		}
		function le(a, e) {
			if (a.indexOf(e[0]) === -1 && a.indexOf(e[1]) === -1) return -1;
			let t = 0;
			for (let n = 0; n < a.length; n++) if (a[n] === "\\") n++;
			else if (a[n] === e[0]) t++;
			else if (a[n] === e[1] && (t--, t < 0)) return n;
			return t > 0 ? -2 : -1;
		}
		function X(a, e = 0) {
			let t = e, n = "";
			for (let i of a) if (i === "	") {
				let r = 4 - t % 4;
				n += " ".repeat(r), t += r;
			} else n += i, t++;
			return n;
		}
		function Se(a, e, t, n, i) {
			let r = e.href, o = e.title || null, s = a[1].replace(i.other.outputLinkReplace, "$1"), l = a[0].charAt(0) === "!", u = n.state.inLink, c = n.state.linkEmitted, p = n.state.inRawBlock;
			n.state.inLink = !0, n.state.linkEmitted = !1;
			let d = n.inlineTokens(s), g = n.state.linkEmitted;
			if (n.state.linkEmitted = c, n.state.inLink = u, !l) {
				if (g) {
					n.state.inRawBlock = p;
					return;
				}
				n.state.linkEmitted = !0;
			}
			return {
				type: l ? "image" : "link",
				raw: t,
				href: r,
				title: o,
				text: s,
				tokens: d
			};
		}
		function Lt(a, e, t) {
			let n = a.match(t.other.indentCodeCompensation);
			if (n === null) return e;
			let i = n[1];
			return e.split(`
`).map((r) => {
				let o = r.match(t.other.beginningSpace);
				if (o === null) return r;
				let [s] = o;
				return r.slice(Math.min(s.length, i.length));
			}).join(`
`);
		}
		function _e(a, e, t, n) {
			if (!e.includes("<")) return !1;
			for (let i = 0; i < e.length; i++) {
				if (e[i] === "\\") {
					i++;
					continue;
				}
				if (e[i] === "`") {
					let s = n.inline.code.exec(e.slice(i));
					if (s) {
						i += s[0].length - 1;
						continue;
					}
				}
				if (e[i] !== "<") continue;
				let r = a.slice(t + i), o = n.inline.tag.exec(r) || n.inline.autolink.exec(r);
				if (o) {
					if (o[0].length > e.length - i) return !0;
					i += o[0].length - 1;
				}
			}
			return !1;
		}
		var _ = class {
			options;
			rules;
			lexer;
			constructor(e) {
				this.options = e || y;
			}
			space(e) {
				let t = this.rules.block.newline.exec(e);
				if (t && t[0].length > 0) return {
					type: "space",
					raw: t[0]
				};
			}
			code(e) {
				let t = this.rules.block.code.exec(e);
				if (t) {
					let n = this.options.pedantic ? t[0] : ae(t[0]);
					return {
						type: "code",
						raw: n,
						codeBlockStyle: "indented",
						text: n.replace(this.rules.other.codeRemoveIndent, "")
					};
				}
			}
			fences(e) {
				let t = this.rules.block.fences.exec(e);
				if (t) {
					let n = t[0], i = Lt(n, t[3] || "", this.rules);
					return {
						type: "code",
						raw: n,
						lang: t[2] ? t[2].trim().replace(this.rules.inline.anyPunctuation, "$1") : t[2],
						text: i
					};
				}
			}
			heading(e) {
				let t = this.rules.block.heading.exec(e);
				if (t) {
					let n = t[2].trim();
					if (this.rules.other.endingHash.test(n)) {
						let i = A(n, "#");
						(this.options.pedantic || !i || this.rules.other.endingSpaceTabChar.test(i)) && (n = i.trim());
					}
					return {
						type: "heading",
						raw: A(t[0], `
`),
						depth: t[1].length,
						text: n,
						tokens: this.lexer.inline(n)
					};
				}
			}
			hr(e) {
				let t = this.rules.block.hr.exec(e);
				if (t) return {
					type: "hr",
					raw: A(t[0], `
`)
				};
			}
			blockquote(e) {
				let t = this.rules.block.blockquote.exec(e);
				if (t) {
					let n = A(t[0], `
`).split(`
`), i = "", r = "", o = [];
					for (; n.length > 0;) {
						let s = !1, l = [], u;
						for (u = 0; u < n.length; u++) if (this.rules.other.blockquoteStart.test(n[u])) l.push(n[u]), s = !0;
						else if (!s) l.push(n[u]);
						else break;
						n = n.slice(u);
						let c = l.join(`
`), p = c.replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
						i = i ? `${i}
${c}` : c, r = r ? `${r}
${p}` : p;
						let d = this.lexer.state.top;
						if (this.lexer.state.top = !0, this.lexer.blockTokens(p, o, !0), this.lexer.state.top = d, n.length === 0) break;
						let g = o.at(-1);
						if (g?.type === "code" || g?.type === "heading" || g?.type === "hr" || g?.type === "html") break;
						if (g?.type === "blockquote") {
							let k = g, P = n.join(`
`), R = k.raw + `
` + P.replace(this.rules.other.blockquoteSetextReplace2, ""), m = this.blockquote(R);
							o[o.length - 1] = m;
							let E = R.substring(m.raw.length).replace(/^\n/, ""), b = E ? E.split(`
`).length : 0, H = b ? n.slice(0, -b) : n;
							H.length > 0 && (i = `${i}
${H.join(`
`)}`), r = r.substring(0, r.length - k.text.length) + m.text;
							break;
						} else if (g?.type === "list") {
							let k = g, P = k.raw + `
` + n.join(`
`), R = this.list(P);
							o[o.length - 1] = R, i = i.substring(0, i.length - g.raw.length) + R.raw, r = r.substring(0, r.length - k.raw.length) + R.raw, n = P.substring(o.at(-1).raw.length).split(`
`);
							continue;
						}
					}
					return {
						type: "blockquote",
						raw: i,
						tokens: o,
						text: r
					};
				}
			}
			list(e) {
				let t = this.rules.block.list.exec(e);
				if (t) {
					let n = e, i = () => n.length - e.length, r = t[1].trim(), o = r.length > 1, s = {
						type: "list",
						raw: "",
						ordered: o,
						start: o ? +r.slice(0, -1) : "",
						loose: !1,
						items: []
					};
					r = o ? `\\d{1,9}\\${r.slice(-1)}` : `\\${r}`, this.options.pedantic && (r = o ? r : "[*+-]");
					let l = this.rules.other.listItemRegex(r), u = !1;
					for (; e;) {
						let p = !1, d = "";
						if (!(t = l.exec(e)) || this.rules.block.hr.test(e)) break;
						let g = i();
						e = e.substring(t[0].length);
						let k = t[2].split(`
`, 1)[0], P = t[1].length, R = this.options.pedantic ? X(k, P) : k.replace(this.rules.other.leadingSpaceTab, (W) => X(W, P)), m = e.split(`
`, 1)[0], E = !R.trim(), b = 0;
						if (this.options.pedantic ? (b = 2, d = R.trimStart()) : E ? b = P + 1 : (b = R.search(this.rules.other.nonSpaceChar), b = b > 4 ? 1 : b, d = R.slice(b), b += P), E && this.rules.other.blankLine.test(m) && (e = e.substring(m.length + 1), p = !0), !p) {
							let W = this.rules.other.nextBulletRegex(b), ue = this.rules.other.hrRegex(b), pe = this.rules.other.fencesBeginRegex(b), ce = this.rules.other.headingBeginRegex(b), $e = this.rules.other.htmlBeginRegex(b), Le = this.rules.other.blockquoteBeginRegex(b);
							for (; e;) {
								let he = e.split(`
`, 1)[0], G;
								if (m = he, this.options.pedantic ? (m = m.replace(this.rules.other.listReplaceNesting, "  "), G = m) : G = m.replace(this.rules.other.leadingSpaceTab, (Ae) => X(Ae)), pe.test(m) || ce.test(m) || $e.test(m) || Le.test(m) || W.test(m) || ue.test(m)) break;
								if (G.search(this.rules.other.nonSpaceChar) >= b || !m.trim()) d += `
` + G.slice(b);
								else {
									if (E || R.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4 || pe.test(R) || ce.test(R) || ue.test(R)) break;
									d += `
` + m;
								}
								E = !m.trim(), e = e.substring(he.length + 1), R = G.slice(b);
							}
						}
						let H = n.slice(g, i());
						s.loose || (u ? s.loose = !0 : this.rules.other.doubleBlankLine.test(H) && (u = !0)), s.items.push({
							type: "list_item",
							raw: H,
							task: !!this.options.gfm && this.rules.other.listIsTask.test(d),
							loose: !1,
							text: d,
							tokens: []
						});
					}
					let c = s.items.at(-1);
					if (c) c.raw = c.raw.trimEnd(), c.text = c.text.trimEnd();
					else return;
					s.raw = n.slice(0, i()).trimEnd();
					for (let p of s.items) if (this.lexer.state.top = !1, p.tokens = this.lexer.blockTokens(p.text, []), !s.loose) {
						let d = p.tokens.filter((k) => k.type === "space");
						s.loose = d.length > 0 && d.some((k) => this.rules.other.anyLine.test(k.raw));
					}
					for (let p of s.items) {
						let d = p.tokens[0];
						if (p.task && (d?.type === "text" || d?.type === "paragraph")) {
							p.text = p.text.replace(this.rules.other.listReplaceTask, ""), d.raw = d.raw.replace(this.rules.other.listReplaceTask, ""), d.text = d.text.replace(this.rules.other.listReplaceTask, "");
							for (let k = this.lexer.inlineQueue.length - 1; k >= 0; k--) if (this.rules.other.listIsTask.test(this.lexer.inlineQueue[k].src)) {
								this.lexer.inlineQueue[k].src = this.lexer.inlineQueue[k].src.replace(this.rules.other.listReplaceTask, "");
								break;
							}
							let g = this.rules.other.listTaskCheckbox.exec(p.raw);
							if (g) {
								let k = {
									type: "checkbox",
									raw: g[0] + " ",
									checked: g[0] !== "[ ]"
								};
								p.checked = k.checked, s.loose ? p.tokens[0] && ["paragraph", "text"].includes(p.tokens[0].type) && "tokens" in p.tokens[0] && p.tokens[0].tokens ? (p.tokens[0].raw = k.raw + p.tokens[0].raw, p.tokens[0].text = k.raw + p.tokens[0].text, p.tokens[0].tokens.unshift(k)) : p.tokens.unshift({
									type: "paragraph",
									raw: k.raw,
									text: k.raw,
									tokens: [k]
								}) : p.tokens.unshift(k);
							}
						} else p.task && (p.task = !1);
					}
					if (s.loose) for (let p of s.items) {
						p.loose = !0;
						for (let d of p.tokens) d.type === "text" && (d.type = "paragraph");
					}
					return s;
				}
			}
			html(e) {
				let t = this.rules.block.html.exec(e);
				if (t) {
					let n = ae(t[0]);
					return {
						type: "html",
						block: !0,
						raw: n,
						pre: t[1] === "pre" || t[1] === "script" || t[1] === "style",
						text: n
					};
				}
			}
			def(e) {
				let t = this.rules.block.def.exec(e);
				if (t) {
					if (!this.rules.other.startAngleBracket.test(t[2]) && le(t[2], "()") !== -1) return;
					let n = v(t[1]).replace(this.rules.other.multipleSpaceGlobal, " "), i = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", r = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
					return {
						type: "def",
						tag: n,
						raw: A(t[0], `
`),
						href: i,
						title: r
					};
				}
			}
			table(e) {
				let t = this.rules.block.table.exec(e);
				if (!t || !this.rules.other.tableDelimiter.test(t[2])) return;
				let n = oe(t[1]), i = t[2].replace(this.rules.other.tableAlignChars, "").split("|"), r = t[3]?.trim() ? t[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], o = {
					type: "table",
					raw: A(t[0], `
`),
					header: [],
					align: [],
					rows: []
				};
				if (n.length === i.length) {
					for (let s of i) this.rules.other.tableAlignRight.test(s) ? o.align.push("right") : this.rules.other.tableAlignCenter.test(s) ? o.align.push("center") : this.rules.other.tableAlignLeft.test(s) ? o.align.push("left") : o.align.push(null);
					for (let s = 0; s < n.length; s++) o.header.push({
						text: n[s],
						tokens: this.lexer.inline(n[s]),
						header: !0,
						align: o.align[s]
					});
					for (let s of r) o.rows.push(oe(s, o.header.length).map((l, u) => ({
						text: l,
						tokens: this.lexer.inline(l),
						header: !1,
						align: o.align[u]
					})));
					return o;
				}
			}
			lheading(e) {
				let t = this.rules.block.lheading.exec(e);
				if (t) {
					let n = t[1].trim();
					return {
						type: "heading",
						raw: A(t[0], `
`),
						depth: t[2].charAt(0) === "=" ? 1 : 2,
						text: n,
						tokens: this.lexer.inline(n)
					};
				}
			}
			paragraph(e) {
				let t = this.rules.block.paragraph.exec(e);
				if (t) {
					let n = t[1].charAt(t[1].length - 1) === `
` ? t[1].slice(0, -1) : t[1];
					return {
						type: "paragraph",
						raw: t[0],
						text: n,
						tokens: this.lexer.inline(n)
					};
				}
			}
			text(e) {
				let t = this.rules.block.text.exec(e);
				if (t) return {
					type: "text",
					raw: t[0],
					text: t[0],
					tokens: this.lexer.inline(t[0])
				};
			}
			escape(e) {
				let t = this.rules.inline.escape.exec(e);
				if (t) return {
					type: "escape",
					raw: t[0],
					text: t[1]
				};
			}
			tag(e) {
				let t = this.rules.inline.tag.exec(e);
				if (t) return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = !0 : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = !1), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = !0 : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = !1), {
					type: "html",
					raw: t[0],
					inLink: this.lexer.state.inLink,
					inRawBlock: this.lexer.state.inRawBlock,
					block: !1,
					text: t[0]
				};
			}
			link(e) {
				if (this.lexer.state.linkParenPossible === !1) return;
				let t = this.rules.inline.link.exec(e);
				if (t) {
					let n = t[0].charAt(0) === "!" ? 2 : 1;
					if (!this.options.pedantic && _e(e, t[1], n, this.rules)) return;
					let i = t[2].trim();
					if (!this.options.pedantic && this.rules.other.startAngleBracket.test(i)) {
						if (!this.rules.other.endAngleBracket.test(i)) return;
						let s = A(i.slice(0, -1), "\\");
						if ((i.length - s.length) % 2 === 0) return;
					} else {
						let s = le(t[2], "()");
						if (s === -2) return;
						if (s > -1) {
							let u = (t[0].indexOf("!") === 0 ? 5 : 4) + t[1].length + s;
							t[2] = t[2].substring(0, s), t[0] = t[0].substring(0, u).trim(), t[3] = "";
						}
					}
					let r = t[2], o = "";
					if (this.options.pedantic) {
						let s = this.rules.other.pedanticHrefTitle.exec(r);
						s && (r = s[1], o = s[3]);
					} else o = t[3] ? t[3].slice(1, -1) : "";
					return r = r.trim(), this.rules.other.startAngleBracket.test(r) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(i) ? r = r.slice(1) : r = r.slice(1, -1)), Se(t, {
						href: r && r.replace(this.rules.inline.anyPunctuation, "$1"),
						title: o && o.replace(this.rules.inline.anyPunctuation, "$1")
					}, t[0], this.lexer, this.rules);
				}
			}
			reflink(e, t) {
				let n;
				if ((n = this.rules.inline.reflink.exec(e)) || (n = this.rules.inline.nolink.exec(e))) {
					let i = n[0].charAt(0) === "!" ? 2 : 1;
					if (!this.options.pedantic && _e(e, n[1], i, this.rules)) return;
					let o = t[v((n[2] || n[1]).replace(this.rules.other.multipleSpaceGlobal, " "))];
					if (!o) {
						let s = n[0].charAt(0);
						return {
							type: "text",
							raw: s,
							text: s
						};
					}
					return Se(n, o, n[0], this.lexer, this.rules);
				}
			}
			emStrong(e, t, n = "") {
				let i = this.rules.inline.emStrongLDelim.exec(e);
				if (!i || !i[1] && !i[2] && !i[3] && !i[4] || i[4] && n.match(this.rules.other.unicodeAlphaNumeric)) return;
				if (!(i[1] || i[3] || "") || !n || this.rules.inline.punctuation.exec(n)) {
					let o = [...i[0]].length - 1, s, l, u = o, c = 0, p = i[0][0], d = n === p, g = p === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd;
					for (g.lastIndex = 0, t = t.slice(-1 * e.length + o); (i = g.exec(t)) !== null;) {
						if (s = i[1] || i[2] || i[3] || i[4] || i[5] || i[6], !s) continue;
						if (l = [...s].length, i[3] || i[4]) {
							u += l;
							continue;
						} else if (i[5] || i[6]) {
							if (o % 3 && !((o + l) % 3)) {
								c += l;
								continue;
							}
							if (d) break;
						}
						if (u -= l, u > 0) continue;
						l = Math.min(l, l + u + c);
						let k = [...i[0]][0].length, P = e.slice(0, o + i.index + k + l);
						if (Math.min(o, l) % 2) {
							let m = P.slice(1, -1);
							return {
								type: "em",
								raw: P,
								text: m,
								tokens: this.lexer.inlineTokens(m)
							};
						}
						let R = P.slice(2, -2);
						return {
							type: "strong",
							raw: P,
							text: R,
							tokens: this.lexer.inlineTokens(R)
						};
					}
				}
			}
			codespan(e) {
				let t = this.rules.inline.code.exec(e);
				if (t) {
					let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), i = this.rules.other.nonSpaceChar.test(n), r = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
					return i && r && (n = n.substring(1, n.length - 1)), {
						type: "codespan",
						raw: t[0],
						text: n
					};
				}
			}
			br(e) {
				let t = this.rules.inline.br.exec(e);
				if (t) return {
					type: "br",
					raw: t[0]
				};
			}
			del(e, t, n = "") {
				let i = this.rules.inline.delLDelim.exec(e);
				if (!i) return;
				if (!(i[1] || "") || !n || this.rules.inline.punctuation.exec(n)) {
					let o = [...i[0]].length - 1, s, l, u = o, c = this.rules.inline.delRDelim;
					for (c.lastIndex = 0, t = t.slice(-1 * e.length + o); (i = c.exec(t)) !== null;) {
						if (s = i[1] || i[2] || i[3] || i[4] || i[5] || i[6], !s || (l = [...s].length, l !== o)) continue;
						if (i[3] || i[4]) {
							u += l;
							continue;
						}
						if (u -= l, u > 0) continue;
						l = Math.min(l, l + u);
						let p = [...i[0]][0].length, d = e.slice(0, o + i.index + p + l), g = d.slice(o, -o);
						return {
							type: "del",
							raw: d,
							text: g,
							tokens: this.lexer.inlineTokens(g)
						};
					}
				}
			}
			autolink(e) {
				let t = this.rules.inline.autolink.exec(e);
				if (t) {
					let n, i;
					return t[2] === "@" ? (n = t[1], i = "mailto:" + n) : (n = t[1], i = n), {
						type: "link",
						raw: t[0],
						text: n,
						href: i,
						autolink: !0,
						tokens: [{
							type: "text",
							raw: n,
							text: n
						}]
					};
				}
			}
			url(e) {
				let t;
				if (t = this.rules.inline.url.exec(e)) {
					let n, i;
					if (t[2] === "@") n = t[0], i = "mailto:" + n;
					else {
						let r;
						do
							r = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
						while (r !== t[0]);
						n = t[0], t[1] === "www." ? i = "http://" + t[0] : i = t[0];
					}
					return {
						type: "link",
						raw: t[0],
						text: n,
						href: i,
						autolink: !0,
						tokens: [{
							type: "text",
							raw: n,
							text: n
						}]
					};
				}
			}
			inlineText(e) {
				let t = this.rules.inline.text.exec(e);
				if (t) {
					let n = this.lexer.state.inRawBlock;
					return {
						type: "text",
						raw: t[0],
						text: n ? t[0] : ye(t[0]),
						escaped: n
					};
				}
			}
		};
		var T = class a {
			tokens;
			options;
			state;
			inlineQueue;
			tokenizer;
			constructor(e) {
				this.tokens = [], this.tokens.links = Object.create(null), this.options = e || y, this.options.tokenizer = this.options.tokenizer || new _(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = {
					inLink: !1,
					inRawBlock: !1,
					linkEmitted: !1,
					linkParenPossible: !0,
					top: !0
				};
				let t = {
					other: x,
					block: F.normal,
					inline: Z.normal
				};
				this.options.pedantic ? (t.block = F.pedantic, t.inline = Z.pedantic) : this.options.gfm && (t.block = F.gfm, this.options.breaks ? t.inline = Z.breaks : t.inline = Z.gfm), this.tokenizer.rules = t;
			}
			static get rules() {
				return {
					block: F,
					inline: Z
				};
			}
			static lex(e, t) {
				return new a(t).lex(e);
			}
			static lexInline(e, t) {
				return new a(t).inlineTokens(e);
			}
			lex(e) {
				e = e.replace(x.carriageReturn, `
`), this.blockTokens(e, this.tokens);
				for (let t = 0; t < this.inlineQueue.length; t++) {
					let n = this.inlineQueue[t];
					this.inlineTokens(n.src, n.tokens);
				}
				return this.inlineQueue = [], this.tokens;
			}
			blockTokens(e, t = [], n = !1) {
				this.tokenizer.lexer = this, this.options.pedantic && (e = e.replace(x.tabCharGlobal, "    ").replace(x.spaceLine, ""));
				let i = Infinity;
				for (; e;) {
					if (e.length < i) i = e.length;
					else {
						this.infiniteLoopError(e.charCodeAt(0));
						break;
					}
					let r;
					if (this.options.extensions?.block?.some((s) => (r = s.call({ lexer: this }, e, t)) ? (e = e.substring(r.raw.length), t.push(r), !0) : !1)) continue;
					if (r = this.tokenizer.space(e)) {
						e = e.substring(r.raw.length);
						let s = t.at(-1);
						r.raw.length === 1 && s !== void 0 ? s.raw += `
` : t.push(r);
						continue;
					}
					if (r = this.tokenizer.code(e)) {
						e = e.substring(r.raw.length);
						let s = t.at(-1);
						s?.type === "paragraph" || s?.type === "text" ? (s.raw += (s.raw.endsWith(`
`) ? "" : `
`) + r.raw, s.text += `
` + r.text, this.inlineQueue.at(-1).src = s.text) : t.push(r);
						continue;
					}
					if (r = this.tokenizer.fences(e)) {
						e = e.substring(r.raw.length), t.push(r);
						continue;
					}
					if (r = this.tokenizer.heading(e)) {
						e = e.substring(r.raw.length), t.push(r);
						continue;
					}
					if (r = this.tokenizer.hr(e)) {
						e = e.substring(r.raw.length), t.push(r);
						continue;
					}
					if (r = this.tokenizer.blockquote(e)) {
						e = e.substring(r.raw.length), t.push(r);
						continue;
					}
					if (r = this.tokenizer.list(e)) {
						e = e.substring(r.raw.length), t.push(r);
						continue;
					}
					if (r = this.tokenizer.html(e)) {
						e = e.substring(r.raw.length), t.push(r);
						continue;
					}
					if (r = this.tokenizer.def(e)) {
						e = e.substring(r.raw.length);
						let s = t.at(-1);
						s?.type === "paragraph" || s?.type === "text" ? (s.raw += (s.raw.endsWith(`
`) ? "" : `
`) + r.raw, s.text += `
` + r.raw, this.inlineQueue.at(-1).src = s.text) : this.tokens.links[r.tag] || (this.tokens.links[r.tag] = {
							href: r.href,
							title: r.title
						}, t.push(r));
						continue;
					}
					if (r = this.tokenizer.table(e)) {
						e = e.substring(r.raw.length), t.push(r);
						continue;
					}
					if (r = this.tokenizer.lheading(e)) {
						e = e.substring(r.raw.length), t.push(r);
						continue;
					}
					let o = e;
					if (this.options.extensions?.startBlock) {
						let s = Infinity, l = e.slice(1), u;
						this.options.extensions.startBlock.forEach((c) => {
							u = c.call({ lexer: this }, l), typeof u == "number" && u >= 0 && (s = Math.min(s, u));
						}), s < Infinity && s >= 0 && (o = e.substring(0, s + 1));
					}
					if (this.state.top && (r = this.tokenizer.paragraph(o))) {
						let s = t.at(-1);
						n && s?.type === "paragraph" ? (s.raw += (s.raw.endsWith(`
`) ? "" : `
`) + r.raw, s.text += `
` + r.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = s.text) : t.push(r), n = o.length !== e.length, e = e.substring(r.raw.length);
						continue;
					}
					if (r = this.tokenizer.text(e)) {
						e = e.substring(r.raw.length);
						let s = t.at(-1);
						s?.type === "text" ? (s.raw += (s.raw.endsWith(`
`) ? "" : `
`) + r.raw, s.text += `
` + r.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = s.text) : t.push(r);
						continue;
					}
					if (e) {
						this.infiniteLoopError(e.charCodeAt(0));
						break;
					}
				}
				return this.state.top = !0, t;
			}
			inline(e, t = []) {
				return this.inlineQueue.push({
					src: e,
					tokens: t
				}), t;
			}
			linkInText(e) {
				if (!e.includes("[")) return !1;
				let t = this.tokenizer.rules.inline.link;
				for (let n of e.matchAll(this.tokenizer.rules.inline.blockSkip)) if (t.test(n[0]) && e.charAt(n.index - 1) !== "!") return !0;
				for (let n of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)) {
					let i = n[0], r = i.lastIndexOf("[");
					if (!(i.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, v(i.slice(r + 1, -1)))) && !(r > 1 && this.linkInText(i.slice(1, r - 1)))) return !0;
				}
				return !1;
			}
			inlineTokens(e, t = []) {
				this.tokenizer.lexer = this;
				let n = this.state.linkParenPossible;
				this.state.linkParenPossible = n && e.includes(")");
				try {
					return this.#e(e, t);
				} finally {
					this.state.linkParenPossible = n;
				}
			}
			#e(e, t) {
				let n = e;
				if (this.tokens.links && e.includes("[")) {
					let s = this.tokenizer.rules.inline.reflinkSearch, l = (u) => {
						let c = u.lastIndexOf("[");
						if (!Object.hasOwn(this.tokens.links, v(u.slice(c + 1, -1)))) return u;
						if (c > 1 && u.charAt(0) !== "!") {
							let p = u.slice(1, c - 1);
							if (this.linkInText(p)) return "[" + p.replace(s, l) + "][" + "a".repeat(u.length - c - 2) + "]";
						}
						return "[" + "a".repeat(u.length - 2) + "]";
					};
					n = n.replace(s, l);
				}
				n = n.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (s, l, u) => u ? "+".repeat(s.length) : l ? l + s.slice(l.length, -l.length).replace(/`/g, "+") + l : s), n = n.replace(this.tokenizer.rules.inline.blockSkip, (s, l, u) => {
					let c = u ? u.length : 0;
					return s.slice(0, c) + "[" + "a".repeat(s.length - c - 2) + "]";
				}), n = this.options.hooks?.emStrongMask?.call({ lexer: this }, n) ?? n;
				let i = !1, r = "", o = Infinity;
				for (; e;) {
					if (e.length < o) o = e.length;
					else {
						this.infiniteLoopError(e.charCodeAt(0));
						break;
					}
					i || (r = ""), i = !1;
					let s;
					if (this.options.extensions?.inline?.some((u) => (s = u.call({ lexer: this }, e, t)) ? (e = e.substring(s.raw.length), t.push(s), !0) : !1)) continue;
					if (s = this.tokenizer.escape(e)) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					if (s = this.tokenizer.tag(e)) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					if (s = this.tokenizer.link(e)) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					if (s = this.tokenizer.reflink(e, this.tokens.links)) {
						e = e.substring(s.raw.length);
						let u = t.at(-1);
						s.type === "text" && u?.type === "text" ? (u.raw += s.raw, u.text += s.text) : t.push(s);
						continue;
					}
					if (s = this.tokenizer.emStrong(e, n, r)) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					if (s = this.tokenizer.codespan(e)) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					if (s = this.tokenizer.br(e)) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					if (s = this.tokenizer.del(e, n, r)) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					if (s = this.tokenizer.autolink(e)) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					if (!this.state.inLink && (s = this.tokenizer.url(e))) {
						e = e.substring(s.raw.length), t.push(s);
						continue;
					}
					let l = e;
					if (this.options.extensions?.startInline) {
						let u = Infinity, c = e.slice(1), p;
						this.options.extensions.startInline.forEach((d) => {
							p = d.call({ lexer: this }, c), typeof p == "number" && p >= 0 && (u = Math.min(u, p));
						}), u < Infinity && u >= 0 && (l = e.substring(0, u + 1));
					}
					if (s = this.tokenizer.inlineText(l)) {
						e = e.substring(s.raw.length), s.raw.slice(-1) !== "_" && (r = s.raw.slice(-1)), i = !0;
						let u = t.at(-1);
						u?.type === "text" ? (u.raw += s.raw, u.text += s.text) : t.push(s);
						continue;
					}
					if (e) {
						this.infiniteLoopError(e.charCodeAt(0));
						break;
					}
				}
				return t;
			}
			infiniteLoopError(e) {
				let t = "Infinite loop on byte: " + e;
				if (this.options.silent) console.error(t);
				else throw new Error(t);
			}
		};
		var $ = class {
			options;
			parser;
			constructor(e) {
				this.options = e || y;
			}
			space(e) {
				return "";
			}
			code({ text: e, lang: t, escaped: n }) {
				let i = (t || "").match(x.notSpaceStart)?.[0], r = e ? e.replace(x.endingNewline, "") + `
` : "";
				return i ? "<pre><code class=\"language-" + w(i) + "\">" + (n ? r : w(r, !0)) + `</code></pre>
` : "<pre><code>" + (n ? r : w(r, !0)) + `</code></pre>
`;
			}
			blockquote({ tokens: e }) {
				return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
			}
			html({ text: e }) {
				return e;
			}
			def(e) {
				return "";
			}
			heading({ tokens: e, depth: t }) {
				return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
			}
			hr(e) {
				return `<hr>
`;
			}
			list(e) {
				let t = e.ordered, n = e.start, i = "";
				for (let s = 0; s < e.items.length; s++) {
					let l = e.items[s];
					i += this.listitem(l);
				}
				let r = t ? "ol" : "ul", o = t && n !== 1 ? " start=\"" + n + "\"" : "";
				return "<" + r + o + `>
` + i + "</" + r + `>
`;
			}
			listitem(e) {
				return `<li>${this.parser.parse(e.tokens)}</li>
`;
			}
			checkbox({ checked: e }) {
				return "<input " + (e ? "checked=\"\" " : "") + "disabled=\"\" type=\"checkbox\"> ";
			}
			paragraph({ tokens: e }) {
				return `<p>${this.parser.parseInline(e)}</p>
`;
			}
			table(e) {
				let t = "", n = "";
				for (let r = 0; r < e.header.length; r++) n += this.tablecell(e.header[r]);
				t += this.tablerow({ text: n });
				let i = "";
				for (let r = 0; r < e.rows.length; r++) {
					let o = e.rows[r];
					n = "";
					for (let s = 0; s < o.length; s++) n += this.tablecell(o[s]);
					i += this.tablerow({ text: n });
				}
				return i && (i = `<tbody>${i}</tbody>`), `<table>
<thead>
` + t + `</thead>
` + i + `</table>
`;
			}
			tablerow({ text: e }) {
				return `<tr>
${e}</tr>
`;
			}
			tablecell(e) {
				let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
				return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
			}
			strong({ tokens: e }) {
				return `<strong>${this.parser.parseInline(e)}</strong>`;
			}
			em({ tokens: e }) {
				return `<em>${this.parser.parseInline(e)}</em>`;
			}
			codespan({ text: e }) {
				return `<code>${w(e, !0)}</code>`;
			}
			br(e) {
				return "<br>";
			}
			del({ tokens: e }) {
				return `<del>${this.parser.parseInline(e)}</del>`;
			}
			link({ href: e, title: t, text: n, tokens: i, autolink: r }) {
				let o = r ? w(n, !0) : this.parser.parseInline(i), s = ie(e);
				if (s === null) return o;
				e = w(s, r);
				let l = "<a href=\"" + e + "\"";
				return t && (l += " title=\"" + w(t) + "\""), l += ">" + o + "</a>", l;
			}
			image({ href: e, title: t, text: n, tokens: i }) {
				i && (n = this.parser.parseInline(i, this.parser.textRenderer));
				let r = ie(e);
				if (r === null) return w(n);
				e = r;
				let o = `<img src="${w(e)}" alt="${w(n)}"`;
				return t && (o += ` title="${w(t)}"`), o += ">", o;
			}
			text(e) {
				return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : w(e.text);
			}
		};
		var z = class {
			strong({ text: e }) {
				return e;
			}
			em({ text: e }) {
				return e;
			}
			codespan({ text: e }) {
				return e;
			}
			del({ text: e }) {
				return e;
			}
			html({ text: e }) {
				return e;
			}
			text({ text: e }) {
				return e;
			}
			link({ text: e }) {
				return "" + e;
			}
			image({ text: e }) {
				return "" + e;
			}
			br() {
				return "";
			}
			checkbox({ raw: e }) {
				return e;
			}
		};
		var O = class a {
			options;
			renderer;
			textRenderer;
			constructor(e) {
				this.options = e || y, this.options.renderer = this.options.renderer || new $(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new z();
			}
			static parse(e, t) {
				return new a(t).parse(e);
			}
			static parseInline(e, t) {
				return new a(t).parseInline(e);
			}
			parse(e) {
				this.renderer.parser = this;
				let t = "";
				for (let n = 0; n < e.length; n++) {
					let i = e[n];
					if (this.options.extensions?.renderers?.[i.type]) {
						let o = i, s = this.options.extensions.renderers[o.type].call({ parser: this }, o);
						if (s !== !1 || ![
							"space",
							"hr",
							"heading",
							"code",
							"table",
							"blockquote",
							"list",
							"checkbox",
							"html",
							"def",
							"paragraph",
							"text"
						].includes(o.type)) {
							t += s || "";
							continue;
						}
					}
					let r = i;
					switch (r.type) {
						case "space":
							t += this.renderer.space(r);
							break;
						case "hr":
							t += this.renderer.hr(r);
							break;
						case "heading":
							t += this.renderer.heading(r);
							break;
						case "code":
							t += this.renderer.code(r);
							break;
						case "table":
							t += this.renderer.table(r);
							break;
						case "blockquote":
							t += this.renderer.blockquote(r);
							break;
						case "list":
							t += this.renderer.list(r);
							break;
						case "checkbox":
							t += this.renderer.checkbox(r);
							break;
						case "html":
							t += this.renderer.html(r);
							break;
						case "def":
							t += this.renderer.def(r);
							break;
						case "paragraph":
							t += this.renderer.paragraph(r);
							break;
						case "text":
							t += this.renderer.text(r);
							break;
						default: {
							let o = "Token with \"" + r.type + "\" type was not found.";
							if (this.options.silent) return console.error(o), "";
							throw new Error(o);
						}
					}
				}
				return t;
			}
			parseInline(e, t = this.renderer) {
				this.renderer.parser = this;
				let n = "";
				for (let i = 0; i < e.length; i++) {
					let r = e[i];
					if (this.options.extensions?.renderers?.[r.type]) {
						let s = this.options.extensions.renderers[r.type].call({ parser: this }, r);
						if (s !== !1 || ![
							"escape",
							"html",
							"link",
							"image",
							"checkbox",
							"strong",
							"em",
							"codespan",
							"br",
							"del",
							"text"
						].includes(r.type)) {
							n += s || "";
							continue;
						}
					}
					let o = r;
					switch (o.type) {
						case "escape":
							n += t.text(o);
							break;
						case "html":
							n += t.html(o);
							break;
						case "link":
							n += t.link(o);
							break;
						case "image":
							n += t.image(o);
							break;
						case "checkbox":
							n += t.checkbox(o);
							break;
						case "strong":
							n += t.strong(o);
							break;
						case "em":
							n += t.em(o);
							break;
						case "codespan":
							n += t.codespan(o);
							break;
						case "br":
							n += t.br(o);
							break;
						case "del":
							n += t.del(o);
							break;
						case "text":
							n += t.text(o);
							break;
						default: {
							let s = "Token with \"" + o.type + "\" type was not found.";
							if (this.options.silent) return console.error(s), "";
							throw new Error(s);
						}
					}
				}
				return n;
			}
		};
		var L = class {
			options;
			block;
			constructor(e) {
				this.options = e || y;
			}
			static passThroughHooks = /* @__PURE__ */ new Set([
				"preprocess",
				"postprocess",
				"processAllTokens",
				"emStrongMask"
			]);
			static passThroughHooksRespectAsync = /* @__PURE__ */ new Set([
				"preprocess",
				"postprocess",
				"processAllTokens"
			]);
			preprocess(e) {
				return e;
			}
			postprocess(e) {
				return e;
			}
			processAllTokens(e) {
				return e;
			}
			emStrongMask(e) {
				return e;
			}
			provideLexer(e = this.block) {
				return e ? T.lex : T.lexInline;
			}
			provideParser(e = this.block) {
				return e ? O.parse : O.parseInline;
			}
		};
		function C(a, e) {
			if (Array.isArray(e)) for (let t = 0; t < e.length; t++) a.push(e[t]);
			else a.push(e);
		}
		var U = class {
			defaults = B();
			options = this.setOptions;
			parse = this.parseMarkdown(!0);
			parseInline = this.parseMarkdown(!1);
			Parser = O;
			Renderer = $;
			TextRenderer = z;
			Lexer = T;
			Tokenizer = _;
			Hooks = L;
			constructor(...e) {
				this.use(...e);
			}
			walkTokens(e, t) {
				let n = [];
				for (let i of e) switch (C(n, t.call(this, i)), i.type) {
					case "table": {
						let r = i;
						for (let o of r.header) C(n, this.walkTokens(o.tokens, t));
						for (let o of r.rows) for (let s of o) C(n, this.walkTokens(s.tokens, t));
						break;
					}
					case "list": {
						let r = i;
						C(n, this.walkTokens(r.items, t));
						break;
					}
					default: {
						let r = i;
						this.defaults.extensions?.childTokens?.[r.type] ? this.defaults.extensions.childTokens[r.type].forEach((o) => {
							let s = r[o].flat(Infinity);
							C(n, this.walkTokens(s, t));
						}) : r.tokens && C(n, this.walkTokens(r.tokens, t));
					}
				}
				return n;
			}
			use(...e) {
				let t = this.defaults.extensions || {
					renderers: {},
					childTokens: {}
				};
				return e.forEach((n) => {
					let i = { ...n };
					if (i.async = this.defaults.async || i.async || !1, n.extensions && (n.extensions.forEach((r) => {
						if (!r.name) throw new Error("extension name required");
						if ("renderer" in r) {
							let o = t.renderers[r.name];
							o ? t.renderers[r.name] = function(...s) {
								let l = r.renderer.apply(this, s);
								return l === !1 && (l = o.apply(this, s)), l;
							} : t.renderers[r.name] = r.renderer;
						}
						if ("tokenizer" in r) {
							if (!r.level || r.level !== "block" && r.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
							let o = t[r.level];
							o ? o.unshift(r.tokenizer) : t[r.level] = [r.tokenizer], r.start && (r.level === "block" ? t.startBlock ? t.startBlock.push(r.start) : t.startBlock = [r.start] : r.level === "inline" && (t.startInline ? t.startInline.push(r.start) : t.startInline = [r.start]));
						}
						"childTokens" in r && r.childTokens && (t.childTokens[r.name] = r.childTokens);
					}), i.extensions = t), n.renderer) {
						let r = this.defaults.renderer || new $(this.defaults);
						for (let o in n.renderer) {
							if (!(o in r)) throw new Error(`renderer '${o}' does not exist`);
							if (["options", "parser"].includes(o)) continue;
							let s = o, l = n.renderer[s], u = r[s];
							r[s] = (...c) => {
								let p = l.apply(r, c);
								return p === !1 && (p = u.apply(r, c)), p || "";
							};
						}
						i.renderer = r;
					}
					if (n.tokenizer) {
						let r = this.defaults.tokenizer || new _(this.defaults);
						for (let o in n.tokenizer) {
							if (!(o in r)) throw new Error(`tokenizer '${o}' does not exist`);
							if ([
								"options",
								"rules",
								"lexer"
							].includes(o)) continue;
							let s = o, l = n.tokenizer[s], u = r[s];
							r[s] = (...c) => {
								let p = l.apply(r, c);
								return p === !1 && (p = u.apply(r, c)), p;
							};
						}
						i.tokenizer = r;
					}
					if (n.hooks) {
						let r = this.defaults.hooks || new L();
						for (let o in n.hooks) {
							if (!(o in r)) throw new Error(`hook '${o}' does not exist`);
							if (["options", "block"].includes(o)) continue;
							let s = o, l = n.hooks[s], u = r[s];
							L.passThroughHooks.has(o) ? r[s] = (c) => {
								if (this.defaults.async && L.passThroughHooksRespectAsync.has(o)) return (async () => {
									let d = await l.call(r, c);
									return u.call(r, d);
								})();
								let p = l.call(r, c);
								return u.call(r, p);
							} : r[s] = (...c) => {
								if (this.defaults.async) return (async () => {
									let d = await l.apply(r, c);
									return d === !1 && (d = await u.apply(r, c)), d;
								})();
								let p = l.apply(r, c);
								return p === !1 && (p = u.apply(r, c)), p;
							};
						}
						i.hooks = r;
					}
					if (n.walkTokens) {
						let r = this.defaults.walkTokens, o = n.walkTokens;
						i.walkTokens = function(s) {
							let l = [];
							return l.push(o.call(this, s)), r && C(l, r.call(this, s)), l;
						};
					}
					this.defaults = {
						...this.defaults,
						...i
					};
				}), this;
			}
			setOptions(e) {
				return this.defaults = {
					...this.defaults,
					...e
				}, this;
			}
			lexer(e, t) {
				return T.lex(e, t ?? this.defaults);
			}
			parser(e, t) {
				return O.parse(e, t ?? this.defaults);
			}
			parseMarkdown(e) {
				return (n, i) => {
					let r = { ...i }, o = {
						...this.defaults,
						...r
					}, s = this.onError(!!o.silent, !!o.async);
					if (this.defaults.async === !0 && r.async === !1) return s(/* @__PURE__ */ new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
					if (typeof n > "u" || n === null) return s(/* @__PURE__ */ new Error("marked(): input parameter is undefined or null"));
					if (typeof n != "string") return s(/* @__PURE__ */ new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
					if (o.hooks && (o.hooks.options = o, o.hooks.block = e), o.async) return (async () => {
						let l = o.hooks ? await o.hooks.preprocess(n) : n, c = await (o.hooks ? await o.hooks.provideLexer(e) : e ? T.lex : T.lexInline)(l, o), p = o.hooks ? await o.hooks.processAllTokens(c) : c;
						o.walkTokens && await Promise.all(this.walkTokens(p, o.walkTokens));
						let g = await (o.hooks ? await o.hooks.provideParser(e) : e ? O.parse : O.parseInline)(p, o);
						return o.hooks ? await o.hooks.postprocess(g) : g;
					})().catch(s);
					try {
						o.hooks && (n = o.hooks.preprocess(n));
						let u = (o.hooks ? o.hooks.provideLexer(e) : e ? T.lex : T.lexInline)(n, o);
						o.hooks && (u = o.hooks.processAllTokens(u)), o.walkTokens && this.walkTokens(u, o.walkTokens);
						let p = (o.hooks ? o.hooks.provideParser(e) : e ? O.parse : O.parseInline)(u, o);
						return o.hooks && (p = o.hooks.postprocess(p)), p;
					} catch (l) {
						return s(l);
					}
				};
			}
			onError(e, t) {
				return (n) => {
					if (n.message += `
Please report this to https://github.com/markedjs/marked.`, e) {
						let i = "<p>An error occurred:</p><pre>" + w(n.message + "", !0) + "</pre>";
						return t ? Promise.resolve(i) : i;
					}
					if (t) return Promise.reject(n);
					throw n;
				};
			}
		};
		var I = new U();
		function f(a, e) {
			return I.parse(a, e);
		}
		f.options = f.setOptions = function(a) {
			return I.setOptions(a), f.defaults = I.defaults, V(f.defaults), f;
		};
		f.getDefaults = B;
		f.defaults = y;
		function At(...a) {
			return I.use(...a), f.defaults = I.defaults, V(f.defaults), f;
		}
		f.use = At;
		f.walkTokens = function(a, e) {
			return I.walkTokens(a, e);
		};
		f.parseInline = I.parseInline;
		f.Parser = O;
		f.parser = O.parse;
		f.Renderer = $;
		f.TextRenderer = z;
		f.Lexer = T;
		f.lexer = T.lex;
		f.Tokenizer = _;
		f.Hooks = L;
		f.parse = f;
		f.options;
		f.setOptions;
		f.walkTokens;
		f.parseInline;
		O.parse;
		T.lex;
		//#endregion
		//#region src/core/issue-form.ts
		/**
		* Issue-form vocabulary the card excerpt recognizes.
		*
		* Issue forms from an issue tracker (and the zh templates this family's repositories use)
		* write the same section headings and empty-field placeholders on every issue.
		* The patterns are data about those forms, not UI copy, so they live in the
		* shared core rather than in a locale dictionary; the browser half imports them.
		*
		* @module @linxin666/dsh-client-ui-task-board/core/issue-form
		*/
		/** Section headings whose body is the issue's own summary (zh and en forms). */
		const SUMMARY_HEADING = /^(?:摘要|概要|概述|简介|描述|问题描述|问题|现象|summary|description|overview|problem|what happened)$/i;
		/** Values an issue form writes for an empty field. */
		const EMPTY_FIELD = /^(?:_?no response_?|n\/a|none|无|暂无)$/i;
		/** A trailing colon (ASCII or full-width) after a heading. */
		const HEADING_COLON = /[:\uFF1A]\s*$/;
		//#endregion
		//#region \0dsh-css:packages/dsh-task-board/src/client/board/task-markdown.module.css.mjs
		var task_markdown_module_css_default = {
			"blockquote": "o4zLLq_blockquote",
			"codeBlock": "o4zLLq_codeBlock",
			"heading1": "o4zLLq_heading1",
			"heading2": "o4zLLq_heading2",
			"heading3": "o4zLLq_heading3",
			"heading4": "o4zLLq_heading4",
			"heading5": "o4zLLq_heading5",
			"heading6": "o4zLLq_heading6",
			"imagePlaceholder": "o4zLLq_imagePlaceholder",
			"inlineCode": "o4zLLq_inlineCode",
			"link": "o4zLLq_link",
			"list": "o4zLLq_list",
			"listItem": "o4zLLq_listItem",
			"markdownRoot": "o4zLLq_markdownRoot",
			"paragraph": "o4zLLq_paragraph",
			"table": "o4zLLq_table",
			"taskCheckbox": "o4zLLq_taskCheckbox",
			"taskItem": "o4zLLq_taskItem"
		};
		//#endregion
		//#region src/client/board/task-markdown.tsx
		function safeHref(value) {
			try {
				const url = new URL(value);
				return [
					"http:",
					"https:",
					"mailto:"
				].includes(url.protocol) ? url.href : void 0;
			} catch {
				return;
			}
		}
		function plain(tokens, separator = "") {
			return tokens.map((token) => {
				if (token.type === "html" || token.type === "def" || token.type === "hr") return "";
				if (token.type === "list") return token.items.map((item) => plain(item.tokens)).join(" ");
				if (token.type === "table") {
					const table = token;
					return [table.header, ...table.rows].map((row) => row.map((cell) => plain(cell.tokens)).join(" ")).join(" ");
				}
				if ("tokens" in token && Array.isArray(token.tokens)) return plain(token.tokens);
				return "text" in token ? String(token.text) : " ";
			}).join(separator);
		}
		/** Readable summary without changing the task source or creating DOM HTML. */
		function markdownToPlainText(source) {
			return plain(T.lex(source, { gfm: true }), " ").replace(/\s+/g, " ").trim();
		}
		/**
		* Card excerpt: the plain text a reader can tell cards apart by.
		*
		* Issue-form bodies open with identical boilerplate (a duplicate-search
		* checkbox, a plugin field, an issue-type field), so the plain-text prefix of
		* every synced card read the same. The excerpt drops section headings, lists
		* made only of checkboxes, raw HTML, rules and empty-field placeholders; when a
		* summary-like section exists its body wins. A description that loses
		* everything to those rules falls back to its full plain text, so no card goes
		* blank. The stored description is never changed.
		* @param source - the task description (Markdown).
		*/
		function markdownExcerpt(source) {
			const blocks = [];
			const summary = [];
			let inSummary = false;
			for (const token of T.lex(source, { gfm: true })) {
				if (token.type === "heading") {
					inSummary = SUMMARY_HEADING.test(plain([token]).replace(HEADING_COLON, "").trim());
					continue;
				}
				if (token.type === "space" || token.type === "html" || token.type === "hr" || token.type === "def") continue;
				if (token.type === "list" && token.items.every((item) => item.task)) continue;
				const text = plain([token], " ").replace(/\s+/g, " ").trim();
				if (text === "" || EMPTY_FIELD.test(text)) continue;
				(inSummary ? summary : blocks).push(text);
			}
			const picked = (summary.length > 0 ? summary : blocks).join(" ").trim();
			return picked === "" ? markdownToPlainText(source) : picked;
		}
		function renderTokens(tokens) {
			return tokens.map((token, index) => {
				const children = "tokens" in token && Array.isArray(token.tokens) ? renderTokens(token.tokens) : "text" in token ? String(token.text) : null;
				let node;
				switch (token.type) {
					case "space":
					case "def":
					case "html":
						node = null;
						break;
					case "heading":
						node = (0, react.createElement)(`h${token.depth}`, { className: task_markdown_module_css_default[`heading${token.depth}`] }, children);
						break;
					case "paragraph":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: task_markdown_module_css_default.paragraph,
							children
						});
						break;
					case "strong":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children });
						break;
					case "em":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("em", { children });
						break;
					case "del":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("del", { children });
						break;
					case "codespan":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
							className: task_markdown_module_css_default.inlineCode,
							children: token.text
						});
						break;
					case "code":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
							className: task_markdown_module_css_default.codeBlock,
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: token.text })
						});
						break;
					case "br":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("br", {});
						break;
					case "hr":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("hr", {});
						break;
					case "blockquote":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("blockquote", {
							className: task_markdown_module_css_default.blockquote,
							children
						});
						break;
					case "link": {
						const href = safeHref(token.href);
						node = href ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
							className: task_markdown_module_css_default.link,
							href,
							target: "_blank",
							rel: "noopener noreferrer",
							children
						}) : children;
						break;
					}
					case "image":
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: token.text });
						break;
					case "list": {
						const list = token;
						const items = list.items.map((item, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
							className: task_markdown_module_css_default.listItem,
							children: [
								item.task && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: item.checked === true,
									disabled: true,
									readOnly: true
								}),
								" ",
								renderTokens(item.tokens)
							]
						}, i));
						node = list.ordered ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ol", {
							className: task_markdown_module_css_default.list,
							start: list.start || 1,
							children: items
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
							className: task_markdown_module_css_default.list,
							children: items
						});
						break;
					}
					case "table": {
						const table = token;
						node = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							style: { overflowX: "auto" },
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("table", {
								className: task_markdown_module_css_default.table,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tr", { children: table.header.map((cell, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", { children: renderTokens(cell.tokens) }, i)) }) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tbody", { children: table.rows.map((row, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tr", { children: row.map((cell, j) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", { children: renderTokens(cell.tokens) }, j)) }, i)) })]
							})
						});
						break;
					}
					default: node = children;
				}
				return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react.Fragment, { children: node }, index);
			});
		}
		/** Markdown rendered as React nodes: raw HTML and automatic image loads are disabled. */
		function TaskMarkdown({ source }) {
			const content = (0, react.useMemo)(() => renderTokens(T.lex(source, { gfm: true })), [source]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: task_markdown_module_css_default.markdownRoot,
				children: content
			});
		}
		//#endregion
		//#region src/client/board/TaskCard.tsx
		/**
		* Task card: the board's column item. The stretched open control opens the
		* task detail — it never executes anything directly (detail holds the Run
		* button).
		*
		* The card is an `article` with one stretched `button` rather than a button
		* itself: interactive content inside a button is invalid HTML, and the card
		* carries its own quick actions (open the execution session, a provider's
		* link such as the tracker issue). The article owns the pointer click and
		* ignores clicks that land on a quick action; the stretched open button is the
		* keyboard and accessibility target, and its click bubbles into the same
		* handler, so the detail opens exactly once either way.
		*
		* Memoized: the card re-renders only when its own task record changes, so a
		* status/filter update on one card (or scrolling) never re-renders every
		* card on the board. The per-card callbacks are built with a stable task
		* reference by the board, so the memo boundary is effective.
		*/
		/**
		* Built formatters, keyed by time zone ('' = the browser's own). Constructing
		* an Intl.DateTimeFormat is orders of magnitude more expensive than formatting
		* with one, and the board renders dozens of timestamps per SSE frame; the
		* cached formatter keeps that cost off the render path.
		*/
		const HOST_TIMESTAMP_FORMATS = /* @__PURE__ */ new Map();
		function hostTimestampFormat(timeZone) {
			const key = timeZone ?? "";
			const cached = HOST_TIMESTAMP_FORMATS.get(key);
			if (cached !== void 0) return cached;
			const format = new Intl.DateTimeFormat(void 0, {
				dateStyle: "medium",
				timeStyle: "medium",
				...timeZone === void 0 ? {} : { timeZone }
			});
			HOST_TIMESTAMP_FORMATS.set(key, format);
			return format;
		}
		/** Compact relative/absolute time label. */
		function formatHostTimestamp(ms, timeZone) {
			try {
				return hostTimestampFormat(timeZone).format(new Date(ms));
			} catch {
				return new Date(ms).toISOString();
			}
		}
		function formatTime(ms, timeZone) {
			const date = new Date(ms);
			const minutes = Math.floor((Date.now() - ms) / 6e4);
			if (minutes < 1) return t("time.justNow");
			if (minutes < 60) return `${minutes}m`;
			if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
			if (timeZone !== void 0) return formatHostTimestamp(ms, timeZone);
			return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
		}
		/** Cached YYYY-MM-DD formatters, keyed by time zone ('' = the browser's own). */
		const CARD_DATE_FORMATS = /* @__PURE__ */ new Map();
		/**
		* Card time label: relative within a day, otherwise the calendar date read in
		* the Host time zone (the same zone the tooltip and the detail view use), so a
		* card never shows a browser-local date beside a Host-zone tooltip.
		* @param ms - the instant.
		* @param timeZone - Host IANA zone; absent uses the browser zone.
		* @param now - the current instant.
		*/
		function formatCardTime(ms, timeZone, now = Date.now()) {
			const minutes = Math.floor((now - ms) / 6e4);
			if (minutes < 1) return t("time.justNow");
			if (minutes < 60) return `${minutes}m`;
			if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
			const key = timeZone ?? "";
			try {
				let format = CARD_DATE_FORMATS.get(key);
				if (format === void 0) {
					format = new Intl.DateTimeFormat("en-CA", {
						year: "numeric",
						month: "2-digit",
						day: "2-digit",
						...timeZone === void 0 ? {} : { timeZone }
					});
					CARD_DATE_FORMATS.set(key, format);
				}
				return format.format(new Date(ms));
			} catch {
				return new Date(ms).toISOString().slice(0, 10);
			}
		}
		function TaskCardInner({ task, pending, timeZone, onClick, onOpenSession, compact = false, subtaskCount = 0, isSubtask = false, subtasksDone = 0, subtasksRunning = 0, subtasksFailed = 0 }) {
			const { cardDecoration } = useTaskBoardSeats();
			const runs = task.executions.length;
			const summary = (0, react.useMemo)(() => markdownToPlainText(task.title) || task.title, [task.title]);
			const title = (0, react.useMemo)(() => splitTitleKind(summary), [summary]);
			const excerpt = (0, react.useMemo)(() => compact ? "" : markdownExcerpt(task.description), [task.description, compact]);
			const archived = task.archivedAt !== void 0;
			const busy = hasOpenExecution(task);
			const isDraggable = !archived && !busy && !pending;
			const outcome = cardOutcome(task, archived);
			const latest = outcome.latest;
			const timeline = cardTimeline(task, archived);
			const resultText = latest?.result !== void 0 ? t(RESULT_KEY[latest.result]) : "";
			const sessionId = latest?.sessionId;
			const tagNames = (task.tags ?? []).map((tag) => tag.name);
			const ariaLabel = [
				title.kind === void 0 ? summary : `${title.kind}: ${title.text}`,
				!archived && pending ? t("board.pending") : "",
				!archived && busy ? t("detail.result.running") : "",
				!archived && !busy && resultText !== "" ? resultText : "",
				outcome.declared ? t("card.declared") : "",
				subtasksFailed > 0 ? t("card.subtasksFailed", { count: String(subtasksFailed) }) : "",
				tagNames.length > 0 ? t("card.tagsLabel", { tags: tagNames.join(", ") }) : ""
			].filter(Boolean).join(" · ");
			const tooltip = [
				summary,
				t(timeline.key, { time: formatHostTimestamp(timeline.at, timeZone) }),
				outcome.declared ? t("card.declaredHint") : ""
			].filter(Boolean).join("\n");
			const runningLabel = !archived && latest !== void 0 && executionLabel(latest) === "running" ? latest.ownResult === void 0 ? t("detail.result.running") : t("detail.subtasks.waiting") : "";
			const settledResult = archived ? void 0 : latest?.result;
			const resultPrefix = settledResult === void 0 && !busy && resultText !== "" ? `${resultText} · ` : "";
			const runLine = latest === void 0 ? void 0 : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: board_module_css_default.cardRun,
				"data-dsh-part": "card-run",
				"data-result": settledResult,
				"data-declared": outcome.declared || void 0,
				title: outcome.declared ? t("card.declaredHint") : void 0,
				children: [settledResult !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: board_module_css_default.cardResult,
					"data-result": settledResult,
					children: resultText
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					className: board_module_css_default.cardRuns,
					children: [
						resultPrefix,
						runs,
						" ",
						t("board.runs"),
						outcome.declared ? ` · ${t("card.declared")}` : ""
					]
				})]
			});
			const sessionMark = sessionId !== void 0 && (onOpenSession !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: `${board_module_css_default.cardSession} ${board_module_css_default.cardAction}`,
				"data-dsh-part": "card-session",
				title: t("card.openSession"),
				"aria-label": t("card.openSession"),
				onClick: () => {
					onOpenSession(sessionId);
				},
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconSession, { size: 14 })
			}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: board_module_css_default.cardSession,
				title: sessionId,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconSession, { size: 12 })
			}));
			const decoration = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: board_module_css_default.cardDecoration,
				children: cardDecoration({ task })
			});
			const timeLabel = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: board_module_css_default.cardTime,
				"data-dsh-part": "card-time",
				children: t(timeline.key, { time: formatCardTime(timeline.at, timeZone) })
			});
			const kindBadge = title.kind !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: board_module_css_default.cardKind,
				"data-dsh-part": "card-kind",
				children: title.kind
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("article", {
				className: board_module_css_default.card,
				"data-status": archived ? "archived" : task.status,
				"data-tone": outcome.tone,
				"data-compact": compact || void 0,
				"data-dsh-part": "card",
				"data-pending": pending || void 0,
				draggable: isDraggable,
				onDragStart: isDraggable ? (event) => {
					event.dataTransfer.setData("text/plain", task.id);
					event.dataTransfer.effectAllowed = "move";
				} : void 0,
				title: tooltip,
				onClick: (event) => {
					if (event.target.closest("a, button:not([data-dsh-part=\"card-open\"])") !== null) return;
					onClick();
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: board_module_css_default.cardOpen,
						"data-dsh-part": "card-open",
						"aria-label": ariaLabel
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: board_module_css_default.cardTitleRow,
						children: [kindBadge, /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.cardTitle,
							"data-dsh-part": "card-title",
							children: title.text
						})]
					}),
					compact ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: board_module_css_default.cardMeta,
						children: [
							decoration,
							timeLabel,
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: board_module_css_default.cardSpinnerSlot,
								"aria-hidden": "true",
								children: !archived && (busy || pending) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: board_module_css_default.cardSpinner })
							})
						]
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						task.tags !== void 0 && task.tags.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.cardTags,
							children: task.tags.map((tag) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: board_module_css_default.cardTag,
								"data-tag-tone": tagTone(tag.name),
								"data-dsh-part": "tag-badge",
								"data-tag-hint": tag.promptPrefix === void 0 ? void 0 : tag.promptPrefix,
								title: tag.promptPrefix === void 0 ? tag.name : tag.promptPrefix,
								children: tag.name
							}, tag.name))
						}),
						excerpt !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.cardExcerpt,
							"data-dsh-part": "card-excerpt",
							children: excerpt
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: board_module_css_default.cardMeta,
							children: [
								decoration,
								isSubtask && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.cardSubtask,
									"data-dsh-part": "subtask-badge",
									children: t("card.subtask")
								}),
								subtaskCount > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: board_module_css_default.cardSubtask,
									"data-dsh-part": "subtask-count",
									"data-tone": subtasksFailed > 0 ? "failed" : subtasksRunning > 0 ? "running" : subtasksDone === subtaskCount ? "done" : void 0,
									title: t("card.subtasksBreakdown", {
										total: String(subtaskCount),
										done: String(subtasksDone),
										running: String(subtasksRunning),
										failed: String(subtasksFailed)
									}),
									children: [
										t("card.subtasks", { count: String(subtaskCount) }),
										subtasksFailed > 0 ? " · " + t("card.subtasksFailed", { count: String(subtasksFailed) }) : "",
										subtasksFailed === 0 && subtasksRunning > 0 ? " · " + t("card.subtasksRunning", { count: String(subtasksRunning) }) : ""
									]
								}),
								timeLabel,
								task.freeze !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.cardSchedule,
									title: task.freeze.goal,
									children: t("card.frozen")
								}),
								!archived && task.schedule?.enabled === true && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: board_module_css_default.cardSchedule,
									title: task.schedule.nextRunAt !== void 0 ? `${t(task.schedule.mode === "once" ? "card.scheduledOnce" : "card.scheduled")} · ${formatHostTimestamp(task.schedule.nextRunAt, timeZone)}` : t(task.schedule.mode === "once" ? "card.scheduledOnce" : "card.scheduled"),
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconClock, { size: 12 }), t(task.schedule.mode === "once" ? "card.scheduledOnce" : "card.scheduled")]
								})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: board_module_css_default.cardStatus,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: board_module_css_default.cardStatusText,
								children: [
									!archived && pending && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: board_module_css_default.cardRunningLabel,
										children: [t("board.pending"), "…"]
									}),
									runningLabel !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: board_module_css_default.cardRunningLabel,
										children: [runningLabel, "…"]
									}),
									runLine
								]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: board_module_css_default.cardStatusTrail,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.cardSpinnerSlot,
									"aria-hidden": "true",
									children: !archived && (busy || pending) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: board_module_css_default.cardSpinner })
								}), sessionMark]
							})]
						})
					] })
				]
			});
		}
		/** Memoized card: re-renders only when the card's own task record changes. */
		const TaskCard = (0, react.memo)(TaskCardInner);
		//#endregion
		//#region src/client/board/parse-model-pref.ts
		/**
		* The model the user last picked for AI parsing, remembered per browser so the
		* next new-task modal starts from it instead of the roster's first entry
		* (issue #1621). An empty value is a real choice — "let the Host use its
		* default model" — and is remembered as such.
		*/
		const PARSE_MODEL_KEY = "dsh-task-board.parse-model";
		/** The nearest browser storage, or undefined when the global itself throws. */
		function defaultStorage() {
			try {
				return globalThis.localStorage;
			} catch {
				return;
			}
		}
		/** The remembered parse model; '' means the Host default (or no preference). */
		function readParseModelPreference(storage = defaultStorage()) {
			try {
				return storage?.getItem(PARSE_MODEL_KEY) ?? "";
			} catch {
				return "";
			}
		}
		/** Remember the picked parse model; '' records the Host-default choice. */
		function writeParseModelPreference(model, storage = defaultStorage()) {
			try {
				storage?.setItem(PARSE_MODEL_KEY, model);
			} catch {}
		}
		//#endregion
		//#region src/client/board/preset-label.ts
		/** Built-in preset id -> display-name key (display sugar only). */
		const BUILTIN_PRESET_LABELS = {
			standard: "preset.builtin.standard",
			ptc: "preset.builtin.ptc",
			minimal: "preset.builtin.minimal",
			cordis: "preset.builtin.cordis"
		};
		/** Whether one roster row is a shipped built-in preset. */
		function isBuiltinPreset(id) {
			return BUILTIN_PRESET_LABELS[id] !== void 0;
		}
		/** Display label of one preset row: built-in label, roster name, or raw id. */
		function presetLabel(preset) {
			const builtin = BUILTIN_PRESET_LABELS[preset.id];
			if (builtin !== void 0 && (preset.name ?? "").trim() === "") return t(builtin);
			return preset.name ?? preset.id;
		}
		/**
		* Label of the empty ("inherit") choice: names the preset a run actually lands
		* on when the card pins nothing, which is the deployment default the roster
		* marks with `isDefault`.
		*/
		function inheritPresetLabel(presets) {
			const fallback = presets.find((preset) => preset.isDefault);
			if (fallback === void 0) return t("exec.mode.inherit");
			return t("exec.mode.inheritWith", { preset: presetLabel(fallback) });
		}
		/**
		* The picker rows of one roster, split into the built-in and the user presets.
		* Both pickers render these rows — the create dialog's mode select and the
		* settings card's default-preset field — so their wording and their
		* unavailable rows cannot drift apart.
		* @param presets - the roster options.
		* @returns one row list per group, in roster order.
		*/
		function presetChoiceRows(presets) {
			const row = (preset) => ({
				id: preset.id,
				label: presetLabel(preset) + (preset.isDefault ? t("exec.mode.defaultSuffix") : "") + (preset.broken !== void 0 ? t("exec.mode.brokenSuffix") : ""),
				disabled: preset.broken !== void 0
			});
			return {
				builtin: presets.filter((preset) => isBuiltinPreset(preset.id)).map(row),
				custom: presets.filter((preset) => !isBuiltinPreset(preset.id)).map(row)
			};
		}
		//#endregion
		//#region src/client/board/ReasoningEffortField.tsx
		/** The controlled reasoning-effort picker. */
		function ReasoningEffortField({ models, modelId, value, pending, onChange }) {
			const efforts = reasoningEffortsFor(models, modelId);
			const unlisted = value !== "" && !efforts.includes(value);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				className: board_module_css_default.field,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: board_module_css_default.fieldLabel,
					children: t("exec.reasoning")
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
					className: board_module_css_default.select,
					value,
					disabled: pending || !reasoningPickerEnabled(models, modelId),
					onChange: (event) => {
						onChange(event.target.value);
					},
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
							value: "",
							children: t("exec.reasoning.inherit")
						}),
						unlisted && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
							value,
							disabled: true,
							children: [value, t("exec.reasoning.unknown")]
						}),
						efforts.map((effort) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
							value: effort,
							children: effort
						}, effort))
					]
				})]
			}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: board_module_css_default.detailText,
				children: t(reasoningHintKey(models, modelId))
			})] });
		}
		//#endregion
		//#region src/client/board/NewTaskModal.tsx
		/**
		* New-task modal: title + description + the prompt that execution will send.
		* Creates through the Host and closes only after the Host confirms it.
		*/
		/**
		* Mark one staged attachment row: the upload state and the failure reason.
		*/
		function markStaged$1(selection, id, patch) {
			return {
				...selection,
				staged: selection.staged.map((staged) => staged.id === id ? {
					...staged,
					...patch
				} : staged)
			};
		}
		/** New-task form overlay. */
		function NewTaskModal({ controller, onClose, initialTask, defaultWorkspaceId, onDuplicateSuccess, parentTask, phase }) {
			const isDuplicate = initialTask !== void 0;
			const [title, setTitle] = (0, react.useState)(initialTask?.title ?? "");
			const [description, setDescription] = (0, react.useState)(initialTask?.description ?? "");
			const [prompt, setPrompt] = (0, react.useState)(initialTask?.prompt ?? "");
			const [seed] = (0, react.useState)(() => {
				const source = parentTask !== void 0 ? {
					kind: "parent",
					task: parentTask
				} : initialTask !== void 0 ? {
					kind: "duplicate",
					task: initialTask
				} : void 0;
				return resolveCardTargets(controller.getSnapshot().host?.cardDefaults, source);
			});
			const [workspaceId, setWorkspaceId] = (0, react.useState)(initialTask?.workspaceId ?? parentTask?.workspaceId ?? defaultWorkspaceId ?? "");
			const [mode, setMode] = (0, react.useState)(seed.mode);
			const [permission, setPermission] = (0, react.useState)(seed.permission);
			const [model, setModel] = (0, react.useState)(seed.model);
			const [reasoningEffort, setReasoningEffort] = (0, react.useState)(seed.reasoningEffort);
			const inheritedPermission = parentTask === void 0 ? void 0 : effectiveTaskPermission(parentTask);
			const [reuseSession, setReuseSession] = (0, react.useState)(initialTask?.reuseSession ?? false);
			const seats = useTaskBoardSeats();
			const composeDrafts = (0, react.useRef)(/* @__PURE__ */ new Map());
			const composeErrors = (0, react.useRef)(/* @__PURE__ */ new Map());
			const [composeSummaries, setComposeSummaries] = (0, react.useState)({});
			const [composeError, setComposeError] = (0, react.useState)(void 0);
			const [submitAttempt, setSubmitAttempt] = (0, react.useState)(0);
			const contribute = (0, react.useCallback)((extensionId, payload, options) => {
				composeDrafts.current.set(extensionId, payload);
				const nextError = options?.error?.trim();
				if (nextError !== void 0 && nextError !== "") composeErrors.current.set(extensionId, nextError);
				else composeErrors.current.delete(extensionId);
				if (composeErrors.current.size === 0) setComposeError((prev) => {
					if (prev !== void 0) setError((current) => current === prev ? void 0 : current);
				});
				const nextSummary = options?.summary?.trim() ?? "";
				setComposeSummaries((current) => {
					if ((current[extensionId] ?? "") === nextSummary) return current;
					const next = { ...current };
					if (nextSummary === "") delete next[extensionId];
					else next[extensionId] = nextSummary;
					return next;
				});
			}, []);
			const [scheduleEnabled, setScheduleEnabled] = (0, react.useState)(initialTask?.schedule?.enabled ?? false);
			const [scheduleMode, setScheduleMode] = (0, react.useState)(initialTask?.schedule?.mode ?? "cron");
			const [scheduleCron, setScheduleCron] = (0, react.useState)(initialTask?.schedule?.cron ?? "");
			const [scheduleAt, setScheduleAt] = (0, react.useState)(() => initialTask?.schedule?.mode === "once" && initialTask.schedule.at !== void 0 ? zonedInputValue(initialTask.schedule.at, initialTask.schedule.timeZone) : defaultZonedInputValue(Date.now(), initialTask?.schedule?.timeZone));
			const [scheduleMaxRunsChoice, setScheduleMaxRunsChoice] = (0, react.useState)(() => runCapOption(initialTask?.schedule?.maxRuns));
			const [scheduleMaxRunsText, setScheduleMaxRunsText] = (0, react.useState)(initialTask?.schedule?.maxRuns === void 0 ? "" : String(initialTask.schedule.maxRuns));
			const [scheduleZone, setScheduleZone] = (0, react.useState)(initialTask?.schedule?.timeZone ?? "");
			const [scheduleError, setScheduleError] = (0, react.useState)(void 0);
			const [freezeText, setFreezeText] = (0, react.useState)("");
			const [freezeError, setFreezeError] = (0, react.useState)(void 0);
			const [handoverText, setHandoverText] = (0, react.useState)(initialTask?.handover?.references !== void 0 ? initialTask.handover.references.join("\n") : "");
			const [tags, setTags] = (0, react.useState)(initialTask?.tags ?? []);
			const [attachments, setAttachments] = (0, react.useState)({
				persisted: initialTask?.attachments ?? [],
				staged: []
			});
			const [attachmentError, setAttachmentError] = (0, react.useState)(void 0);
			const [archiveOriginal, setArchiveOriginal] = (0, react.useState)(true);
			const [error, setError] = (0, react.useState)(void 0);
			const [pending, setPending] = (0, react.useState)(false);
			const [options, setOptions] = (0, react.useState)(controller.getSnapshot().executionOptions);
			const [canParse] = (0, react.useState)(controller.getSnapshot().canParseTask === true);
			const [parseText, setParseText] = (0, react.useState)("");
			const [parseModel, setParseModel] = (0, react.useState)(() => readParseModelPreference());
			const [parsePending, setParsePending] = (0, react.useState)(false);
			const [parseError, setParseError] = (0, react.useState)(void 0);
			const parseAbort = (0, react.useRef)(void 0);
			const models = options.models ?? [];
			const workspaceKnown = workspaceId === "" || options.workspaces.some((item) => item.workspaceId === workspaceId);
			const modeKnown = mode === "" || options.presets.some((item) => item.id === mode);
			const modelKnown = model === "" || models.some((item) => item.id === model);
			(0, react.useEffect)(() => controller.subscribe(() => {
				const snapshot = controller.getSnapshot();
				setOptions(snapshot.executionOptions);
			}), [controller]);
			(0, react.useEffect)(() => {
				if (parseModel === "" || models.length === 0) return;
				if (models.some((option) => option.id === parseModel)) return;
				setParseModel("");
				writeParseModelPreference("");
			}, [parseModel, options.models]);
			const runParse = async () => {
				const text = parseText.trim();
				if (text === "") {
					setParseError(t("new.aiParseEmpty"));
					return;
				}
				const abort = new AbortController();
				parseAbort.current = abort;
				setParsePending(true);
				setParseError(void 0);
				try {
					const draft = await controller.parseTaskDraft({
						text,
						...parseModel === "" ? {} : { model: parseModel }
					}, abort.signal);
					setTitle(draft.title);
					setDescription(draft.description);
					setPrompt(draft.prompt);
				} catch (parseFailure) {
					if (!abort.signal.aborted) setParseError(parseFailure instanceof Error ? parseFailure.message : String(parseFailure));
				} finally {
					parseAbort.current = void 0;
					setParsePending(false);
				}
			};
			/**
			* Create the task through the Host, then optionally start it.
			* @param runAfterCreate - true for the "create and run" action: the task is
			* committed either way, and a refused start opens the task instead of
			* reporting the creation as failed.
			*/
			const submit = async (runAfterCreate) => {
				if (scheduleEnabled) if (scheduleMode === "once") {
					const at = parseZonedInput(scheduleAt, scheduleZone === "" ? hostTimeZone : scheduleZone);
					if (at === void 0 || at <= Date.now()) {
						setScheduleError(t("detail.schedule.atInvalid"));
						return;
					}
				} else {
					const cron = scheduleCron.trim();
					if (cron === "" || !isValidCron(cron)) {
						setScheduleError(t("detail.schedule.invalid"));
						return;
					}
					if (scheduleMaxRunsChoice === "custom") {
						const cap = Number(scheduleMaxRunsText.trim());
						if (scheduleMaxRunsText.trim() === "" || !Number.isInteger(cap) || cap < 1) {
							setScheduleError(t("detail.schedule.maxRunsInvalid"));
							return;
						}
					}
				}
				let freeze = void 0;
				if (freezeText.trim() !== "") {
					const parsed = parseFreezeRequest(freezeText);
					if (!parsed.ok) {
						setFreezeError(parsed.error.message);
						return;
					}
					freeze = {
						...parsed.snapshot,
						...parsed.warnings.includes("redacted") ? { redacted: true } : {}
					};
				}
				const references = handoverText.split("\n").map((line) => line.trim()).filter((line) => line !== "");
				const handover = references.length === 0 ? void 0 : {
					references,
					workspaceId: workspaceId === "" ? void 0 : workspaceId,
					mode: mode === "" ? void 0 : mode,
					permission: permission === "" ? void 0 : permission
				};
				const tagList = cleanTags(tags);
				setSubmitAttempt((count) => count + 1);
				const blockingError = [...composeErrors.current.values()][0];
				if (blockingError !== void 0) {
					setComposeError(blockingError);
					setError(blockingError);
					return;
				}
				setComposeError(void 0);
				const integrations = {};
				for (const [extensionId, draft] of composeDrafts.current) {
					if (draft === void 0) continue;
					if (!isTaskBoardExtensionPayload(draft)) {
						console.warn(`[dsh-task-board] dropped the ${extensionId} new-card draft: not an extension payload, or over the size limit`);
						continue;
					}
					integrations[extensionId] = draft;
				}
				setPending(true);
				const uploaded = [];
				for (const staged of attachments.staged) {
					setAttachments((current) => markStaged$1(current, staged.id, {
						pending: true,
						error: void 0
					}));
					try {
						const attachment = await controller.uploadAttachment(staged.file, staged.kind);
						if (attachment === void 0) throw new Error(t("new.attachments.unavailable"));
						uploaded.push(attachment);
					} catch (uploadError) {
						const message = uploadError instanceof Error ? uploadError.message : String(uploadError);
						setAttachments((current) => markStaged$1(current, staged.id, {
							pending: false,
							error: message
						}));
						setPending(false);
						setError(message);
						return;
					}
				}
				const task = await controller.createTaskConfirmed({
					title,
					description,
					prompt,
					...parentTask === void 0 ? {} : { parentId: parentTask.id },
					freeze,
					handover,
					...workspaceId === "" ? {} : { workspaceId },
					...mode === "" ? {} : { mode },
					...permission === "" ? {} : { permission },
					...model === "" ? {} : { model },
					...reasoningEffort === "" ? {} : { reasoningEffort },
					...reuseSession ? { reuseSession: true } : {},
					...Object.keys(integrations).length === 0 ? {} : { integrations },
					...tagList.length > 0 ? { tags: tagList } : {},
					...attachments.persisted.length + uploaded.length > 0 ? { attachments: dedupeAttachments([...attachments.persisted, ...uploaded]) } : {},
					schedule: scheduleEnabled ? scheduleMode === "once" ? {
						enabled: true,
						mode: "once",
						at: parseZonedInput(scheduleAt, scheduleZone === "" ? hostTimeZone : scheduleZone),
						...scheduleZone === "" ? {} : { timeZone: scheduleZone }
					} : {
						enabled: true,
						mode: "cron",
						cron: scheduleCron.trim(),
						...scheduleMaxRunsChoice === "unlimited" ? {} : { maxRuns: scheduleMaxRunsChoice === "custom" ? Number(scheduleMaxRunsText.trim()) : Number(scheduleMaxRunsChoice) },
						...scheduleZone === "" ? {} : { timeZone: scheduleZone }
					} : void 0
				});
				if (task === void 0) {
					setPending(false);
					setError(controller.getSnapshot().transportError ?? t("new.required"));
					return;
				}
				if (isDuplicate && archiveOriginal && initialTask !== void 0) if (onDuplicateSuccess !== void 0) await onDuplicateSuccess(initialTask.id);
				else await controller.archiveTask(initialTask.id);
				if (runAfterCreate) {
					if (!await controller.runTask(task.id)) controller.openTask(task.id);
				}
				onClose();
			};
			const hostTimeZone = controller.getSnapshot().host?.scheduler.timeZone;
			const scheduleTimeZone = scheduleZone === "" ? hostTimeZone : scheduleZone;
			const scheduleNextRun = !scheduleEnabled ? void 0 : scheduleMode === "once" ? parseZonedInput(scheduleAt, scheduleTimeZone) : scheduleCron.trim() !== "" && isValidCron(scheduleCron) ? nextRunAtMs(scheduleCron, Date.now(), scheduleTimeZone) : void 0;
			const modalTitle = parentTask !== void 0 ? t("new.subtaskTitle") : isDuplicate ? t("new.duplicateTitle") : t("board.new");
			const presetRows = presetChoiceRows(options.presets);
			const inheritLabel = inheritPresetLabel(options.presets);
			const selectedPreset = options.presets.find((preset) => preset.id === mode);
			const modeLabel = mode === "" ? inheritLabel : selectedPreset === void 0 ? mode : presetLabel(selectedPreset);
			const workspaceLabel = workspaceId === "" ? t("exec.workspace.recent") : options.workspaces.find((item) => item.workspaceId === workspaceId)?.title ?? workspaceId;
			const permissionLabel = permission === "" ? inheritedPermission === void 0 ? t("exec.permission.default") : t("exec.permission.inheritParent", { permission: t(`exec.permission.${inheritedPermission}`) }) : t(`exec.permission.${permission}`);
			const modelLabel = model === "" ? t("exec.model.default") : modelDisplayLabel(models.find((item) => item.id === model) ?? { id: model });
			const modelSummary = reasoningEffort === "" ? modelLabel : `${modelLabel} · ${reasoningEffort}`;
			const executionSummary = [
				workspaceLabel,
				modeLabel,
				permissionLabel,
				...model === "" ? [] : [modelSummary]
			].join(" · ");
			const attachmentCount = attachments.persisted.length + attachments.staged.length;
			const attachmentSummary = attachmentCount === 0 ? t("new.summary.none") : t("new.summary.attachmentCount", { count: String(attachmentCount) });
			const tagCount = cleanTags(tags).length;
			const labelsSummary = tagCount === 0 ? t("new.summary.none") : t("new.summary.labelCount", { count: String(tagCount) });
			const runSummaryParts = [...reuseSession ? [t("exec.reuseSession")] : [], ...Object.values(composeSummaries)];
			const runSummary = runSummaryParts.length > 0 ? runSummaryParts.join(" · ") : t("new.summary.none");
			const composeSeat = seats.composeSection({
				contribute,
				...initialTask?.integrations === void 0 ? {} : { initialIntegrations: initialTask.integrations },
				submitAttempt
			});
			const handoverSummary = freezeText.trim() !== "" || handoverText.trim() !== "" ? t("new.summary.filled") : t("new.summary.none");
			const scheduleSummary = !scheduleEnabled ? t("new.summary.scheduleOff") : scheduleMode === "once" ? `${t("detail.schedule.mode.once")} · ${scheduleAt.replace("T", " ")}` : scheduleCron.trim() === "" ? t("new.summary.none") : [scheduleCron.trim(), ...scheduleMaxRunsChoice === "unlimited" ? [] : [t("detail.schedule.maxRunsValue", { count: scheduleMaxRunsChoice === "custom" ? scheduleMaxRunsText : scheduleMaxRunsChoice })]].join(" · ");
			const parseSummary = parseText.trim() === "" ? t("new.summary.none") : t("new.summary.filled");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ModalShell, {
				ariaLabel: modalTitle,
				title: modalTitle,
				error,
				pending,
				submitLabel: t("new.submit"),
				onSubmit: () => {
					submit(false);
				},
				onClose,
				phase,
				secondaryAction: {
					label: t("new.createAndRun"),
					onSubmit: () => {
						submit(true);
					}
				},
				children: [
					canParse && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CollapsibleSection, {
						title: t("new.section.parse"),
						summary: parseSummary,
						forceOpen: parseError !== void 0,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
							className: board_module_css_default.aiParse,
							"data-dsh-part": "ai-parse",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.fieldLabel,
									children: t("new.aiParse")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: board_module_css_default.fieldHint,
									children: t("new.aiParseHint")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
									className: board_module_css_default.input,
									rows: 3,
									value: parseText,
									placeholder: t("new.aiParsePlaceholder"),
									spellCheck: false,
									onChange: (event) => {
										setParseText(event.target.value);
										setParseError(void 0);
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: board_module_css_default.aiParseRow,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
										className: board_module_css_default.select,
										value: parseModel,
										"aria-label": t("new.aiParseModel"),
										onChange: (event) => {
											setParseModel(event.target.value);
											writeParseModelPreference(event.target.value);
										},
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "",
											children: t("exec.model.default")
										}), models.map((option) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: option.id,
											children: modelDisplayLabel(option)
										}, option.id))]
									}), parsePending ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.ghostButton,
										onClick: () => {
											parseAbort.current?.abort();
										},
										children: t("new.aiParseCancel")
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.ghostButton,
										disabled: parseText.trim() === "",
										onClick: () => {
											runParse();
										},
										children: t("new.aiParseRun")
									})]
								}),
								parseError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: board_module_css_default.formError,
									children: parseError
								})
							]
						})
					}),
					parentTask !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react_jsx_runtime.Fragment, { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: board_module_css_default.detailText,
						"data-dsh-part": "subtask-inherit",
						children: [
							t("detail.parent"),
							": ",
							parentTask.title,
							" · ",
							t("new.subtaskInherit")
						]
					}) }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(CollapsibleSection, {
						title: t("new.section.content"),
						defaultOpen: true,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskContentFields, {
							title,
							description,
							prompt,
							onTitleChange: (value) => {
								setTitle(value);
								setError(void 0);
							},
							onDescriptionChange: setDescription,
							onPromptChange: setPrompt
						}), isDuplicate && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: board_module_css_default.scheduleToggle,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: archiveOriginal,
								onChange: (event) => {
									setArchiveOriginal(event.target.checked);
								}
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("new.archiveOriginal") })]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CollapsibleSection, {
						title: t("new.section.labels"),
						summary: labelsSummary,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskTagFields, {
							tags,
							knownTags: collectKnownTags(controller.getSnapshot().tasks),
							onChange: setTags
						})
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(CollapsibleSection, {
						title: t("new.section.attachments"),
						summary: attachmentSummary,
						forceOpen: attachmentError !== void 0,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(AttachmentField, {
							selection: attachments,
							onChange: setAttachments,
							limits: controller.getSnapshot().host?.attachmentLimits,
							disabled: pending,
							onError: (message) => {
								setAttachmentError(message);
							}
						}), attachmentError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_module_css_default.formError,
							children: attachmentError
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(CollapsibleSection, {
						title: t("new.section.execution"),
						summary: executionSummary,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.fieldLabel,
									children: t("new.workspace")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									className: board_module_css_default.select,
									value: workspaceId,
									onChange: (event) => {
										setWorkspaceId(event.target.value);
									},
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "",
											children: t("exec.workspace.recent")
										}),
										!workspaceKnown && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
											value: workspaceId,
											children: [workspaceId, t("exec.mode.removed")]
										}),
										options.workspaces.map((workspace) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: workspace.workspaceId,
											children: workspace.title
										}, workspace.workspaceId))
									]
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.fieldLabel,
									children: t("new.agentPreset")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									className: board_module_css_default.select,
									value: mode,
									onChange: (event) => {
										setMode(event.target.value);
									},
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "",
											children: inheritLabel
										}),
										!modeKnown && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
											value: mode,
											children: [mode, t("exec.mode.removed")]
										}),
										presetRows.builtin.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("optgroup", {
											label: t("exec.mode.builtinGroup"),
											children: presetRows.builtin.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
												value: row.id,
												disabled: row.disabled,
												children: row.label
											}, row.id))
										}),
										presetRows.custom.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("optgroup", {
											label: t("exec.mode.customGroup"),
											children: presetRows.custom.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
												value: row.id,
												disabled: row.disabled,
												children: row.label
											}, row.id))
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.fieldLabel,
									children: t("new.permission")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									className: board_module_css_default.select,
									value: permission,
									onChange: (event) => {
										setPermission(event.target.value);
									},
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "",
										children: inheritedPermission === void 0 ? t("exec.permission.default") : t("exec.permission.inheritParent", { permission: t(`exec.permission.${inheritedPermission}`) })
									}), TASK_PERMISSIONS.map((id) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: id,
										children: t(`exec.permission.${id}`)
									}, id))]
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.fieldLabel,
									children: t("new.model")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									className: board_module_css_default.select,
									value: model,
									onChange: (event) => {
										const next = event.target.value;
										setModel(next);
										setReasoningEffort((current) => reconcileReasoningEffort(models, next, current));
									},
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: "",
											children: t("exec.model.default")
										}),
										!modelKnown && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
											value: model,
											children: [model, t("exec.model.unknown")]
										}),
										models.map((item) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: item.id,
											children: modelDisplayLabel(item)
										}, item.id))
									]
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ReasoningEffortField, {
								models,
								modelId: model,
								value: reasoningEffort,
								pending,
								onChange: setReasoningEffort
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(CollapsibleSection, {
						title: t("new.section.run"),
						summary: runSummary,
						defaultOpen: initialTask?.integrations !== void 0 && Object.keys(initialTask.integrations).length > 0 && composeSeat !== null && composeSeat !== void 0,
						forceOpen: composeError !== void 0,
						keepMounted: composeSeat !== null && composeSeat !== void 0,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.scheduleToggle,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									type: "checkbox",
									checked: reuseSession,
									onChange: (event) => {
										setReuseSession(event.target.checked);
									}
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("exec.reuseSession") })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: board_module_css_default.detailText,
								children: t("exec.reuseSessionHint")
							}),
							composeSeat !== null && composeSeat !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskBoardSeatBoundary, { children: composeSeat })
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(CollapsibleSection, {
						title: t("new.section.handover"),
						summary: handoverSummary,
						forceOpen: freezeError !== void 0,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.fieldLabel,
									children: t("new.freeze")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
									className: board_module_css_default.input,
									rows: 4,
									value: freezeText,
									placeholder: t("new.freezePlaceholder"),
									spellCheck: false,
									onChange: (event) => {
										setFreezeText(event.target.value);
										setFreezeError(void 0);
									}
								})]
							}),
							freezeError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: board_module_css_default.formError,
								children: freezeError
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.fieldLabel,
									children: t("new.handover")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("textarea", {
									className: board_module_css_default.input,
									rows: 3,
									value: handoverText,
									placeholder: t("new.handoverPlaceholder"),
									spellCheck: false,
									onChange: (event) => {
										setHandoverText(event.target.value);
									}
								})]
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(CollapsibleSection, {
						title: t("new.section.schedule"),
						summary: scheduleSummary,
						forceOpen: scheduleError !== void 0,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: board_module_css_default.scheduleToggle,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: scheduleEnabled,
								onChange: (event) => {
									setScheduleEnabled(event.target.checked);
									if (!event.target.checked) setScheduleError(void 0);
								}
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.enable") })]
						}), scheduleEnabled && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.scheduleZone,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.mode") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
									className: board_module_css_default.schedulePreset,
									value: scheduleMode,
									"aria-label": t("detail.schedule.mode"),
									onChange: (event) => {
										setScheduleMode(event.target.value);
										setScheduleError(void 0);
									},
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "cron",
										children: t("detail.schedule.mode.cron")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "once",
										children: t("detail.schedule.mode.once")
									})]
								})]
							}),
							scheduleMode === "once" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.scheduleZone,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.at") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: board_module_css_default.input,
									type: "datetime-local",
									value: scheduleAt,
									"aria-label": t("detail.schedule.at"),
									title: t("detail.schedule.atHint"),
									onChange: (event) => {
										setScheduleAt(event.target.value);
										setScheduleError(void 0);
									}
								})]
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: board_module_css_default.scheduleRow,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: `${board_module_css_default.input} ${board_module_css_default.scheduleInput}${scheduleError !== void 0 ? ` ${board_module_css_default.scheduleInputInvalid}` : ""}`,
										value: scheduleCron,
										placeholder: "0 9 * * *",
										spellCheck: false,
										"aria-label": t("detail.schedule.cron"),
										onChange: (event) => {
											setScheduleCron(event.target.value);
											setScheduleError(void 0);
										}
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
										className: board_module_css_default.schedulePreset,
										value: "",
										"aria-label": t("detail.schedule.presets"),
										onChange: (event) => {
											if (event.target.value === "") return;
											setScheduleCron(event.target.value);
											setScheduleError(void 0);
										},
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
											value: "",
											children: [t("detail.schedule.presets"), "…"]
										}), SCHEDULE_PRESETS.map((preset) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: preset.cron,
											children: t(preset.label)
										}, preset.cron))]
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: board_module_css_default.scheduleZone,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.maxRuns") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
										className: board_module_css_default.schedulePreset,
										value: scheduleMaxRunsChoice,
										"aria-label": t("detail.schedule.maxRuns"),
										onChange: (event) => {
											setScheduleMaxRunsChoice(event.target.value);
											setScheduleError(void 0);
											if (event.target.value === "custom") setScheduleMaxRunsText(initialTask?.schedule?.maxRuns === void 0 ? "" : String(initialTask.schedule.maxRuns));
										},
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
												value: "unlimited",
												children: t("detail.schedule.maxRunsUnlimited")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
												value: "1",
												children: t("detail.schedule.maxRunsValue", { count: "1" })
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
												value: "2",
												children: t("detail.schedule.maxRunsValue", { count: "2" })
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
												value: "custom",
												children: t("detail.schedule.maxRunsCustom")
											})
										]
									})]
								}),
								scheduleMaxRunsChoice === "custom" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
									className: board_module_css_default.scheduleZone,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.maxRuns") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: board_module_css_default.input,
										type: "number",
										min: 1,
										step: 1,
										value: scheduleMaxRunsText,
										"aria-label": t("detail.schedule.maxRuns"),
										onChange: (event) => {
											setScheduleMaxRunsText(event.target.value);
											setScheduleError(void 0);
										}
									})]
								})
							] }),
							scheduleError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: board_module_css_default.formError,
								children: scheduleError
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.scheduleZone,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.timeZone") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
									className: board_module_css_default.schedulePreset,
									value: scheduleZone,
									"aria-label": t("detail.schedule.timeZone"),
									title: scheduleMode === "once" ? t("detail.schedule.zoneOnceHint") : t("detail.schedule.timeZoneHint"),
									onChange: (event) => {
										setScheduleZone(event.target.value);
										setScheduleError(void 0);
									},
									children: zoneChoices(hostTimeZone, initialTask?.schedule?.timeZone).map((choice) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: choice.id,
										children: choice.label
									}, choice.id === "" ? "__host" : choice.id))
								})]
							}),
							scheduleError === void 0 && scheduleNextRun !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
								className: board_module_css_default.scheduleMeta,
								children: [
									t("detail.schedule.nextRun"),
									" ",
									nextRunLabel(scheduleNextRun, scheduleTimeZone, formatHostTimestamp, Date.now())
								]
							})
						] })]
					})
				]
			});
		}
		//#endregion
		//#region src/client/board/status-key.ts
		/** Task status → locale key (board column titles and the detail badge). */
		const STATUS_KEY = {
			backlog: "board.status.backlog",
			todo: "board.status.todo",
			running: "board.status.running",
			done: "board.status.done",
			failed: "board.status.failed"
		};
		//#endregion
		//#region src/client/board/ConfirmDialog.tsx
		/**
		* Generic confirm dialog used by destructive actions (task delete).
		*/
		/** Small confirm overlay. */
		function ConfirmDialog({ title, message, confirmLabel, danger, phase = "open", onCancel, onConfirm }) {
			const dialog = useDialog(onCancel, phase);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: board_module_css_default.modalBackdrop,
				"data-state": phase,
				onMouseDown: dialog.onMouseDown,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					ref: dialog.attach,
					className: board_module_css_default.modal,
					role: "alertdialog",
					"aria-modal": "true",
					"aria-label": title,
					tabIndex: -1,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: board_module_css_default.modalTitle,
							children: title
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_module_css_default.confirmMessage,
							children: message
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("footer", {
							className: board_module_css_default.modalFooter,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: board_module_css_default.ghostButton,
								onClick: onCancel,
								children: t("delete.cancel")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: danger ? board_module_css_default.dangerButton : board_module_css_default.primaryButton,
								onClick: onConfirm,
								children: confirmLabel
							})]
						})
					]
				})
			});
		}
		//#endregion
		//#region src/client/board/TagManagerModal.tsx
		/**
		* Label manager: the board's label row can only shrink through here.
		*
		* The filter row is the union of every label in use across the ledger, so a
		* label created once — by an experiment, a pasted task, an import — stayed on
		* the board forever: there was no way to rename a typo, merge two labels that
		* mean the same thing, or remove one nobody uses. This dialog is that way out.
		* It lists the labels with their usage counts and offers the two ledger-wide
		* transitions, both of which go through the controller so the Host ledger stays
		* the authority (and a shared board stays consistent for everyone watching it).
		*
		* Renaming onto a name already in use merges the two labels; the dialog says so
		* before the edit is submitted. Deleting is confirmed first, and the
		* confirmation names how many tasks the label is removed from.
		*
		* Clearing is that same delete applied to a judged set instead of one row: the
		* dialog offers a usage threshold, cleanupCandidates names the labels that are
		* both below it and carried only by finished tasks, and the confirmation lists
		* what would go before anything is written. The Host ledger stays the authority
		* either way — this surface only decides what to ask for.
		*/
		/** Usage the clear control starts on: labels carried by fewer tasks than this. */
		const CLEANUP_THRESHOLD_DEFAULT = 5;
		/** Floor of the threshold field: a label in use always sits on at least one task. */
		const CLEANUP_THRESHOLD_MIN = 1;
		/** Ceiling of the threshold field, which keeps the field a two-digit control. */
		const CLEANUP_THRESHOLD_MAX = 99;
		/**
		* Labels in use, in board order (first occurrence wins, exactly like the
		* filter row), each with its usage count.
		* @param tasks - the whole ledger (board and archive).
		* @returns one row per label.
		*/
		function tagUsage(tasks) {
			const counts = /* @__PURE__ */ new Map();
			for (const task of tasks) for (const tag of task.tags ?? []) counts.set(tag.name, (counts.get(tag.name) ?? 0) + 1);
			return collectKnownTags(tasks).map((tag) => ({
				name: tag.name,
				...tag.promptPrefix === void 0 ? {} : { promptPrefix: tag.promptPrefix },
				count: counts.get(tag.name) ?? 0
			}));
		}
		/**
		* The threshold a typed value actually stands for. A number field only marks an
		* out-of-range value invalid; it still hands the value back, so the range the
		* field declares is folded in here before anything is judged: below the floor
		* becomes the floor, above the ceiling becomes the ceiling, and a value that is
		* not a number at all selects nothing (the manager then answers "no label
		* matches" instead of guessing a bound).
		* @param typed - the raw field value.
		* @returns a threshold inside the field's range, or NaN for "select nothing".
		*/
		function cleanupThreshold(typed) {
			const value = Number(typed);
			if (!Number.isFinite(value)) return NaN;
			return Math.min(CLEANUP_THRESHOLD_MAX, Math.max(CLEANUP_THRESHOLD_MIN, value));
		}
		/**
		* The confirmation body for a cleanup: every label that would go, each with the
		* number of tasks it would be removed from, so the decision is made against
		* names and sizes rather than against a bare count.
		* @param candidates - what the threshold judged, in listing order.
		* @returns the sentence the confirmation shows.
		*/
		function cleanupMessage(candidates) {
			return t("tags.cleanupConfirm", {
				count: String(candidates.length),
				names: candidates.map((candidate) => candidate.name + " (" + candidate.count + ")").join(", ")
			});
		}
		/** Label-manager overlay. */
		function TagManagerModal({ controller, onClose, phase = "open" }) {
			/** The label whose row is being renamed, and the draft name. */
			const [editing, setEditing] = (0, react.useState)(void 0);
			const [draft, setDraft] = (0, react.useState)("");
			const [busy, setBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(void 0);
			const [confirmDelete, setConfirmDelete] = (0, react.useState)(void 0);
			/** What the clear control judged, kept as the draft the confirmation lists. */
			const [confirmCleanup, setConfirmCleanup] = (0, react.useState)(void 0);
			/** The threshold as typed, so an emptied field stays empty instead of snapping back. */
			const [threshold, setThreshold] = (0, react.useState)(String(CLEANUP_THRESHOLD_DEFAULT));
			/** Supporting answer to a clear press (nothing matched), never an error. */
			const [notice, setNotice] = (0, react.useState)(void 0);
			/** Description target of the corner `?`: the same text as its hover text. */
			const ruleId = (0, react.useId)();
			/**
			* Everything this dialog explains, in reading order: what labels are and what
			* renaming or deleting does to the cards, then the clear rule. The body keeps
			* the list alone; the corner `?` carries the prose.
			*/
			const ruleText = `${t("tags.hint")}\n\n${t("tags.cleanupHint")}`;
			const confirmPresence = usePresence(confirmDelete !== void 0);
			const cleanupPresence = usePresence(confirmCleanup !== void 0);
			const dismiss = () => {
				if (editing !== void 0) {
					setEditing(void 0);
					setError(void 0);
					return;
				}
				onClose();
			};
			const dialog = useDialog(dismiss, phase);
			const snapshot = controller.getSnapshot();
			const rows = (0, react.useMemo)(() => tagUsage(snapshot.tasks), [snapshot.tasks]);
			const deleting = rows.find((row) => row.name === confirmDelete);
			/** The label the typed name would merge into, when it is already in use. */
			const mergesInto = editing === void 0 ? void 0 : rows.find((row) => row.name === draft.trim() && row.name !== editing);
			const startRename = (row) => {
				setEditing(row.name);
				setDraft(row.name);
				setError(void 0);
			};
			const submitRename = async (from) => {
				const to = draft.trim();
				if (to === "" || to === from) {
					setEditing(void 0);
					return;
				}
				setBusy(true);
				setError(void 0);
				const accepted = await controller.renameTag(from, to);
				setBusy(false);
				if (accepted) {
					setEditing(void 0);
					return;
				}
				setError(controller.getSnapshot().transportError ?? t("tags.renameFailed"));
			};
			const remove = async (name) => {
				setBusy(true);
				setError(void 0);
				const accepted = await controller.deleteTag(name);
				setBusy(false);
				if (!accepted) setError(controller.getSnapshot().transportError ?? t("tags.deleteFailed"));
			};
			/**
			* Judge the ledger against the typed threshold. Nothing is written here: an
			* empty verdict is answered in place, so a threshold nobody agrees with can
			* never delete anything by itself.
			*/
			const startCleanup = () => {
				setError(void 0);
				setNotice(void 0);
				const candidates = cleanupCandidates(controller.getSnapshot().tasks, cleanupThreshold(threshold));
				if (candidates.length === 0) {
					setNotice(t("tags.cleanupEmpty"));
					return;
				}
				setConfirmCleanup(candidates);
			};
			/**
			* Remove the judged labels one ledger edit at a time, in the order they were
			* listed: each delete is its own Host-confirmed transition, so a refused one
			* leaves the rest of the ledger untouched and only counts as a failure.
			*/
			const clearLabels = async (candidates) => {
				setBusy(true);
				setError(void 0);
				setNotice(void 0);
				let failed = 0;
				for (const candidate of candidates) if (!await controller.deleteTag(candidate.name)) failed += 1;
				setBusy(false);
				if (failed > 0) setError(t("tags.cleanupFailed", { count: String(failed) }));
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: board_module_css_default.modalBackdrop,
					"data-state": phase,
					onMouseDown: dialog.onMouseDown,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						ref: dialog.attach,
						className: board_module_css_default.modal,
						role: "dialog",
						"aria-modal": "true",
						"aria-label": t("tags.title"),
						tabIndex: -1,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
								className: board_module_css_default.modalHeader,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
										className: board_module_css_default.modalTitle,
										children: t("tags.title")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: board_module_css_default.tagCleanup,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: board_module_css_default.helpTipWrap,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: board_module_css_default.helpButton,
													"aria-label": t("tags.help"),
													"aria-describedby": ruleId,
													children: "?"
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													id: ruleId,
													className: board_module_css_default.helpTip,
													role: "tooltip",
													children: ruleText
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: board_module_css_default.scheduleZone,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("tags.cleanupThreshold") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													className: board_module_css_default.input + " " + board_module_css_default.tagCleanupInput,
													type: "number",
													min: CLEANUP_THRESHOLD_MIN,
													max: CLEANUP_THRESHOLD_MAX,
													step: 1,
													inputMode: "numeric",
													value: threshold,
													disabled: busy,
													"aria-label": t("tags.cleanupThreshold"),
													onChange: (event) => {
														setThreshold(event.target.value);
														setNotice(void 0);
														setError(void 0);
													}
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: board_module_css_default.ghostButton,
												disabled: busy,
												onClick: startCleanup,
												children: t("tags.cleanup")
											})
										]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.iconButton,
										"aria-label": t("detail.close"),
										title: t("detail.close"),
										onClick: onClose,
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconClose, { size: 16 })
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: board_module_css_default.modalBody,
								children: [
									notice !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: board_module_css_default.tagCleanupNotice,
										role: "status",
										children: notice
									}),
									rows.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: board_module_css_default.detailText,
										children: t("tags.empty")
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
										className: board_module_css_default.tagManageList,
										children: rows.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
											className: board_module_css_default.tagManageRow,
											children: [editing === row.name ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													className: board_module_css_default.input + " " + board_module_css_default.tagManageInput,
													value: draft,
													maxLength: 32,
													spellCheck: false,
													"aria-label": t("tags.renameLabel", { name: row.name }),
													onChange: (event) => {
														setDraft(event.target.value);
														setError(void 0);
													},
													onKeyDown: (event) => {
														if (event.key === "Enter") submitRename(row.name);
													}
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: board_module_css_default.primaryButton,
													disabled: busy || draft.trim() === "",
													onClick: () => {
														submitRename(row.name);
													},
													children: t("tags.save")
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: board_module_css_default.ghostButton,
													disabled: busy,
													onClick: () => {
														setEditing(void 0);
														setError(void 0);
													},
													children: t("new.cancel")
												})
											] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: board_module_css_default.tagManageName,
													children: row.name
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: board_module_css_default.tagManageCount,
													children: t("tags.usage", { count: String(row.count) })
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: board_module_css_default.ghostButton,
													disabled: busy,
													onClick: () => {
														startRename(row);
													},
													children: t("tags.rename")
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: board_module_css_default.ghostButton,
													disabled: busy,
													onClick: () => {
														setConfirmDelete(row.name);
													},
													children: t("tags.delete")
												})
											] }), editing === row.name && mergesInto !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: board_module_css_default.tagManageMerge,
												children: t("tags.mergeHint", { name: mergesInto.name })
											})]
										}, row.name))
									}),
									error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: board_module_css_default.formError,
										children: error
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("footer", {
								className: board_module_css_default.modalFooter,
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.ghostButton,
									onClick: onClose,
									children: t("tags.done")
								})
							})
						]
					})
				}),
				confirmPresence.mounted && deleting !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConfirmDialog, {
					title: t("tags.deleteTitle"),
					message: t("tags.deleteConfirm", {
						name: deleting.name,
						count: String(deleting.count)
					}),
					confirmLabel: t("tags.deleteOk"),
					danger: true,
					phase: confirmPresence.phase,
					onCancel: () => {
						setConfirmDelete(void 0);
					},
					onConfirm: () => {
						setConfirmDelete(void 0);
						remove(deleting.name);
					}
				}),
				cleanupPresence.mounted && confirmCleanup !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConfirmDialog, {
					title: t("tags.cleanupTitle"),
					message: cleanupMessage(confirmCleanup),
					confirmLabel: t("tags.cleanupOk"),
					danger: true,
					phase: cleanupPresence.phase,
					onCancel: () => {
						setConfirmCleanup(void 0);
					},
					onConfirm: () => {
						const judged = confirmCleanup;
						setConfirmCleanup(void 0);
						clearLabels(judged);
					}
				})
			] });
		}
		//#endregion
		//#region src/client/board/EditTaskModal.tsx
		/**
		* Edit-task modal: title + description + the prompt the next execution will
		* send, pre-filled from the task. Shown only for tasks that have never
		* started executing (the detail view gates on canEditTaskContent); the Host
		* still re-checks at submit, so a task that started running while the modal
		* was open fails closed and the error surfaces here.
		*/
		/** Edit-task form overlay. */
		function EditTaskModal({ controller, task, onClose, phase }) {
			const [title, setTitle] = (0, react.useState)(task.title);
			const [description, setDescription] = (0, react.useState)(task.description);
			const [prompt, setPrompt] = (0, react.useState)(task.prompt);
			const [tags, setTags] = (0, react.useState)(task.tags ?? []);
			const [attachments, setAttachments] = (0, react.useState)({
				persisted: task.attachments ?? [],
				staged: []
			});
			const [attachmentError, setAttachmentError] = (0, react.useState)(void 0);
			const [error, setError] = (0, react.useState)(void 0);
			const [pending, setPending] = (0, react.useState)(false);
			const submit = async () => {
				if (title.trim() === "") {
					setError(t("new.required"));
					return;
				}
				setPending(true);
				const tagList = cleanTags(tags);
				const uploaded = [];
				for (const staged of attachments.staged) {
					setAttachments((current) => markStaged(current, staged.id, {
						pending: true,
						error: void 0
					}));
					try {
						const attachment = await controller.uploadAttachment(staged.file, staged.kind);
						if (attachment === void 0) throw new Error(t("new.attachments.unavailable"));
						uploaded.push(attachment);
					} catch (uploadError) {
						const message = uploadError instanceof Error ? uploadError.message : String(uploadError);
						setAttachments((current) => markStaged(current, staged.id, {
							pending: false,
							error: message
						}));
						setPending(false);
						setError(message);
						return;
					}
				}
				const carried = dedupeAttachments([...attachments.persisted, ...uploaded]);
				const current = task.attachments ?? [];
				const unchanged = current.length === carried.length && current.every((attachment, index) => attachment.attachmentId === carried[index]?.attachmentId);
				const patch = {
					title,
					description,
					prompt,
					...tagList.length > 0 ? { tags: tagList } : task.tags === void 0 ? {} : { tags: null },
					...unchanged ? {} : carried.length > 0 ? { attachments: carried } : { attachments: null }
				};
				if (await controller.updateTask(task.id, patch)) {
					onClose();
					return;
				}
				setPending(false);
				setError(controller.getSnapshot().transportError ?? t("new.required"));
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(ModalShell, {
				ariaLabel: t("edit.title"),
				title: t("edit.title"),
				error,
				pending,
				submitLabel: t("edit.save"),
				onSubmit: () => {
					submit();
				},
				onClose,
				phase,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskContentFields, {
						title,
						description,
						prompt,
						onTitleChange: (value) => {
							setTitle(value);
							setError(void 0);
						},
						onDescriptionChange: setDescription,
						onPromptChange: setPrompt
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskTagFields, {
						tags,
						knownTags: collectKnownTags(controller.getSnapshot().tasks),
						onChange: setTags
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(AttachmentField, {
						selection: attachments,
						onChange: setAttachments,
						limits: controller.getSnapshot().host?.attachmentLimits,
						disabled: pending || task.executions.length > 0,
						lockedHint: task.executions.length > 0 ? t("edit.attachmentsLocked") : void 0,
						onError: (message) => {
							setAttachmentError(message);
						}
					}),
					attachmentError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.formError,
						children: attachmentError
					})
				]
			});
		}
		/**
		* Mark one staged attachment row: the upload state and the failure reason.
		*/
		function markStaged(selection, id, patch) {
			return {
				...selection,
				staged: selection.staged.map((staged) => staged.id === id ? {
					...staged,
					...patch
				} : staged)
			};
		}
		/** Edit-tags modal: edit labels only, shown for tasks after first execution. */
		function EditTagsModal({ controller, task, onClose, phase }) {
			const [tags, setTags] = (0, react.useState)(task.tags ?? []);
			const [error, setError] = (0, react.useState)(void 0);
			const [pending, setPending] = (0, react.useState)(false);
			const submit = async () => {
				setPending(true);
				const tagList = cleanTags(tags);
				const patch = { tags: tagList.length > 0 ? tagList : null };
				if (await controller.updateTask(task.id, patch)) {
					onClose();
					return;
				}
				setPending(false);
				setError(controller.getSnapshot().transportError ?? t("new.required"));
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ModalShell, {
				ariaLabel: t("detail.editTags"),
				title: t("detail.editTags"),
				error,
				pending,
				submitLabel: t("edit.save"),
				onSubmit: () => {
					submit();
				},
				onClose,
				phase,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskTagFields, {
					tags,
					knownTags: collectKnownTags(controller.getSnapshot().tasks),
					onChange: setTags
				})
			});
		}
		//#endregion
		//#region src/client/board/LinkSubtaskModal.tsx
		/**
		* Link-subtask modal: attach an existing on-board root task under the open
		* task. The candidate list mirrors the Host lineage gate (checkParentLink), so
		* a link the Host would refuse is not offered in the first place; the Host
		* still re-checks the action at submit time.
		*/
		/** Link-subtask overlay. */
		function LinkSubtaskModal({ controller, parent, onClose, phase = "open" }) {
			const dialog = useDialog(onClose, phase);
			const [pending, setPending] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(void 0);
			const snapshot = controller.getSnapshot();
			const limit = snapshot.host?.maxSubtaskDepth ?? 1;
			const tasks = snapshot.tasks;
			const candidates = (0, react.useMemo)(() => {
				const lineage = buildLineageIndex(tasks);
				return tasks.filter((task) => task.archivedAt === void 0 && !hasOpenExecution(task) && task.parentId === void 0 && task.id !== parent.id && checkParentLink(tasks, task.id, parent.id, limit, lineage).ok);
			}, [
				tasks,
				parent.id,
				limit
			]);
			const link = async (taskId) => {
				setPending(true);
				setError(void 0);
				if (await controller.setParent(taskId, parent.id)) {
					onClose();
					return;
				}
				setPending(false);
				setError(controller.getSnapshot().transportError ?? t("new.required"));
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: board_module_css_default.modalBackdrop,
				"data-state": phase,
				onMouseDown: dialog.onMouseDown,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					ref: dialog.attach,
					className: board_module_css_default.modal,
					role: "dialog",
					"aria-modal": "true",
					"aria-label": t("link.subtask.title"),
					tabIndex: -1,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: board_module_css_default.modalTitle,
							children: t("link.subtask.title")
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_module_css_default.fieldHint,
							children: t("link.subtask.hint")
						}),
						candidates.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_module_css_default.detailText,
							children: t("link.subtask.empty")
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
							className: board_module_css_default.pickList,
							children: candidates.map((task) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
								className: board_module_css_default.pickRow,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: board_module_css_default.pickTitle,
										children: task.title
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: board_module_css_default.statusBadge,
										"data-status": task.status,
										children: t(STATUS_KEY[task.status])
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.ghostButton,
										disabled: pending,
										onClick: () => {
											link(task.id);
										},
										children: t("link.subtask.confirm")
									})
								]
							}, task.id))
						}),
						error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_module_css_default.formError,
							children: error
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("footer", {
							className: board_module_css_default.modalFooter,
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: board_module_css_default.ghostButton,
								onClick: onClose,
								children: t("new.cancel")
							})
						})
					]
				})
			});
		}
		//#endregion
		//#region src/client/board/ClampedMarkdown.tsx
		/**
		* Clamped markdown body for the detail overlay: a long description or prompt
		* renders behind a max-height clamp with a fade into the dialog surface and
		* an expand toggle, so it no longer pushes the execution settings and the
		* execution history out of view. Content that fits the clamp renders
		* untouched — no toggle, no fade, no extra markup behaviour.
		*/
		/**
		* Clamp height used when the stylesheet is unavailable to the runtime (unit
		* tests). The rendered value lives on `.clampBody[data-clamped='true']` in
		* board.module.css and is read back through getComputedStyle, so the CSS
		* stays the single source of the geometry.
		*/
		const CLAMP_FALLBACK_PX = 160;
		function ClampedMarkdown({ source }) {
			const [expanded, setExpanded] = (0, react.useState)(false);
			const [overflowing, setOverflowing] = (0, react.useState)(false);
			const bodyRef = (0, react.useRef)(null);
			(0, react.useEffect)(() => {
				setExpanded(false);
			}, [source]);
			(0, react.useEffect)(() => {
				const node = bodyRef.current;
				if (node === null) return;
				const measure = () => {
					const declared = Number.parseFloat(getComputedStyle(node).maxHeight);
					const clamp = Number.isFinite(declared) ? declared : CLAMP_FALLBACK_PX;
					setOverflowing(node.scrollHeight > clamp + 1);
				};
				measure();
				if (typeof ResizeObserver === "undefined") return;
				const observer = new ResizeObserver(measure);
				observer.observe(node);
				return () => {
					observer.disconnect();
				};
			}, [source, expanded]);
			const clamped = overflowing && !expanded;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				ref: bodyRef,
				className: board_module_css_default.clampBody,
				"data-clamped": clamped,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskMarkdown, { source })
			}), overflowing && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: `${board_module_css_default.linkButton} ${board_module_css_default.clampToggle}`,
				"aria-expanded": expanded,
				onClick: () => {
					setExpanded(!expanded);
				},
				children: expanded ? t("detail.collapse") : t("detail.expand")
			})] });
		}
		//#endregion
		//#region src/core/workspace-target.ts
		/**
		* The failure text the Host records when a card names no workspace and the
		* deployment has none to resolve it to: the run is refused before any session
		* exists instead of letting `session.create` fall back to the Host process
		* working directory (the desktop app's profile directory), which is never the
		* project the user meant.
		*
		* A finished sentence rather than a code: the ledger stores it as the
		* execution's failure text, which the agent tools serve to a model and which
		* any client prints verbatim. It names the fix, not the mechanism.
		*/
		const MISSING_WORKSPACE_REASON = "this card pins no workspace; choose a workspace on the card before running";
		/**
		* Whether a recorded failure text is the missing-workspace refusal, which the
		* browser half renders in the reader's own language.
		* @param reason - the execution's recorded failure text.
		* @returns true when that run was refused for naming no workspace.
		*/
		function isMissingWorkspaceReason(reason) {
			return reason === MISSING_WORKSPACE_REASON;
		}
		/** Execution outcome → locale key, shared with the history's folded summary. */
		/**
		* A recorded failure text in the reader's own language, for the refusals the
		* board itself produces and can therefore translate. Any other text is the
		* Host's own sentence and is printed verbatim.
		* @param error - the execution's recorded failure text.
		* @returns the localized refusal, or the original text.
		*/
		function failureText(error) {
			if (isMissingWorkspaceReason(error)) return t("exec.error.noWorkspace");
			if (isLegacyAgentTeamsReason(error)) return t("exec.error.legacyAgentTeams");
			return error;
		}
		const EXECUTION_RESULT_KEY = {
			succeeded: "detail.result.succeeded",
			failed: "detail.result.failed",
			cancelled: "detail.result.cancelled"
		};
		/** One execution-history row: identity on the head line, evidence below it. */
		function ExecutionRow({ execution, timeZone, onOpen }) {
			const result = execution.result;
			const external = execution.external === true;
			const recordedConclusion = external && result === "succeeded";
			const conclusion = execution.summary?.text;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
				className: board_module_css_default.executionRow,
				"data-result": result,
				"data-execution-id": execution.id,
				"data-external": external ? "true" : void 0,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: board_module_css_default.executionRowHead,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.executionBadge,
							"data-result": result,
							children: result === void 0 ? t("detail.result.running") : t(EXECUTION_RESULT_KEY[result])
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: board_module_css_default.executionTimes,
							children: [
								t("detail.executionStarted"),
								" ",
								formatTime(execution.startedAt, timeZone),
								execution.endedAt !== void 0 && ` · ${t("detail.executionEnded")} ${formatTime(execution.endedAt, timeZone)}`
							]
						}),
						execution.sessionId !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: board_module_css_default.executionSession,
							onClick: () => {
								onOpen(execution.sessionId);
							},
							title: execution.sessionId,
							children: [t("detail.viewSession"), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconSession, { size: 13 })]
						})
					]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: board_module_css_default.executionRowEvidence,
					children: [
						external && execution.initiatedBy !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.executionTimes,
							title: execution.initiatedBy,
							children: t("detail.execution.external", { agent: execution.initiatedBy })
						}),
						!external && execution.initiatedBy !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.executionTimes,
							title: execution.initiatedBy,
							children: t("detail.execution.initiator", { session: execution.initiatedBy })
						}),
						conclusion !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.executionTimes,
							children: conclusion
						}),
						execution.error !== void 0 && execution.error !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: recordedConclusion ? board_module_css_default.executionTimes : board_module_css_default.executionError,
							children: recordedConclusion ? execution.error : failureText(execution.error)
						})
					]
				})]
			});
		}
		/**
		* Render one card's execution history.
		* @param props - the card's executions, its time zone and the session jump.
		* @returns the newest rows, the disclosure for the rest, and nothing else.
		*/
		function ExecutionLog({ executions, timeZone, onOpenSession }) {
			const [expanded, setExpanded] = (0, react.useState)(false);
			const presence = usePresence(expanded);
			const logId = (0, react.useId)();
			const recent = [...executions].reverse();
			const visible = recent.slice(0, 5);
			const older = recent.slice(5);
			const row = (execution) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExecutionRow, {
				execution,
				timeZone,
				onOpen: onOpenSession
			}, execution.id);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: board_module_css_default.executionLog,
				id: logId,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
						className: board_module_css_default.executionList,
						children: visible.map(row)
					}),
					older.length > 0 && presence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: board_module_css_default.executionExtra,
						"data-execution-fold": presence.phase,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
							className: board_module_css_default.executionList,
							children: older.map(row)
						})
					}),
					older.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: `${board_module_css_default.linkButton} ${board_module_css_default.executionDisclosure}`,
						"aria-expanded": expanded,
						"aria-controls": logId,
						onClick: () => {
							setExpanded(!expanded);
						},
						children: [expanded ? t("detail.collapse") : t("detail.execution.showAll", { count: String(recent.length) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.disclosureChevron,
							"data-open": expanded,
							"aria-hidden": "true"
						})]
					})
				]
			});
		}
		//#endregion
		//#region src/client/board/TaskDetail.tsx
		/**
		* Task detail: the full view of one task — content, prompt, execution
		* history — and the only place execution can be triggered. Also offers
		* delete (with confirmation), manual status moves, and a jump to the
		* execution's session transcript.
		*/
		/**
		* A compact action menu: one trigger on the panel's control track, the choices
		* only while it is open, Escape or an outside press to close, and focus back on
		* the trigger afterwards. The panel's dialog owns Escape on `document` in the
		* capture phase, so the menu answers from the window leg of the same event —
		* otherwise the press would close the whole detail view under the menu.
		*/
		function ActionMenu({ label, items, disabled }) {
			const [open, setOpen] = (0, react.useState)(false);
			const rootRef = (0, react.useRef)(null);
			const triggerRef = (0, react.useRef)(null);
			const menuRef = (0, react.useRef)(null);
			const menuId = (0, react.useId)();
			/** Close the menu; a keyboard user gets the trigger back instead of the document body. */
			const close = (0, react.useCallback)((restoreFocus) => {
				setOpen(false);
				if (restoreFocus) triggerRef.current?.focus();
			}, []);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onKeyDown = (event) => {
					if (event.key !== "Escape") return;
					event.stopPropagation();
					setOpen(false);
					triggerRef.current?.focus();
				};
				const onPointerDown = (event) => {
					const root = rootRef.current;
					if (root !== null && event.target instanceof Node && root.contains(event.target)) return;
					setOpen(false);
				};
				window.addEventListener("keydown", onKeyDown, true);
				document.addEventListener("mousedown", onPointerDown, true);
				return () => {
					window.removeEventListener("keydown", onKeyDown, true);
					document.removeEventListener("mousedown", onPointerDown, true);
				};
			}, [open]);
			(0, react.useEffect)(() => {
				if (!open) return;
				menuRef.current?.querySelector("[role=\"menuitem\"]:not([disabled])")?.focus();
			}, [open]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: board_module_css_default.menuRoot,
				ref: rootRef,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					ref: triggerRef,
					type: "button",
					className: board_module_css_default.ghostButton,
					"aria-haspopup": "menu",
					"aria-expanded": open,
					"aria-controls": menuId,
					disabled,
					onClick: () => {
						setOpen(!open);
					},
					children: [label, /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: board_module_css_default.menuChevron,
						"data-open": open,
						"aria-hidden": "true"
					})]
				}), open && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					ref: menuRef,
					id: menuId,
					className: board_module_css_default.menuPanel,
					role: "menu",
					"aria-label": label,
					children: items.map((item) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						role: "menuitem",
						className: board_module_css_default.menuItem,
						disabled: item.disabled,
						title: item.title,
						onClick: () => {
							close(true);
							item.onSelect();
						},
						children: item.label
					}, item.key))
				})]
			});
		}
		/**
		* One folded region of the detail panel.
		*
		* It reuses the task form's region contract verbatim — `.formSection`, the
		* chevron drawn from borders, the one-line summary, `data-open`, the
		* `data-dsh-part="form-section"` part the semantic-attribute contract already
		* owns — and adds the two things a panel fold needs that a dialog region does
		* not: an `aria-controls` target and a paired exit leg (`usePresence` keeps the
		* body mounted until the close has run). The panel cannot reach into the form
		* module to extend its copy, so the shape is mirrored here rather than forked
		* into a third disclosure style.
		*/
		function FoldSection({ title, summary, hint, children }) {
			const [open, setOpen] = (0, react.useState)(false);
			const presence = usePresence(open);
			const panelId = (0, react.useId)();
			const headerRef = (0, react.useRef)(null);
			const fullLine = hint ?? summary;
			const toggle = () => {
				if (open) {
					const body = panelId === "" ? null : document.getElementById(panelId);
					if (body !== null && body.contains(document.activeElement)) headerRef.current?.focus();
				}
				setOpen(!open);
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: board_module_css_default.formSection,
				"data-dsh-part": "form-section",
				"data-open": open ? "true" : void 0,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					ref: headerRef,
					type: "button",
					className: board_module_css_default.formSectionHeader,
					"aria-expanded": open,
					"aria-controls": panelId,
					title: fullLine === "" ? void 0 : fullLine,
					onClick: toggle,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.formSectionChevron,
							"aria-hidden": "true"
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.formSectionTitle,
							children: title
						}),
						!open && summary !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.formSectionSummary,
							children: summary
						})
					]
				}), presence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: board_module_css_default.formSectionBody,
					id: panelId,
					"data-state": presence.phase,
					children
				})]
			});
		}
		/** The execution-target editor: workspace / mode / permission pickers. */
		function ExecutionSettingsSection({ controller, task, pending, executionOptions }) {
			const options = executionOptions;
			const models = options.models ?? [];
			const workspaceId = task.workspaceId ?? "";
			const mode = task.mode ?? "";
			const permission = task.permission ?? "";
			const model = task.model ?? "";
			const reasoningEffort = task.reasoningEffort ?? "";
			const workspaceKnown = workspaceId === "" || options.workspaces.some((item) => item.workspaceId === workspaceId);
			const modeKnown = mode === "" || options.presets.some((item) => item.id === mode);
			const modelKnown = model === "" || models.some((item) => item.id === model);
			const advancedOn = [];
			if (task.reuseSession === true) advancedOn.push(t("detail.settings.summary.reuseSession"));
			const advancedSummary = advancedOn.length === 0 ? t("detail.settings.summary.none") : advancedOn.join(" · ");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: board_module_css_default.detailSection,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("detail.executionSettings") }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.detailText,
						title: t("exec.hint"),
						children: t("exec.hint.short")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: board_module_css_default.field,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.fieldLabel,
							children: t("new.workspace")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
							className: board_module_css_default.select,
							value: workspaceId,
							disabled: pending,
							onChange: (event) => {
								controller.updateTask(task.id, { workspaceId: event.target.value });
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: "",
									children: t("exec.workspace.recent")
								}),
								!workspaceKnown && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
									value: workspaceId,
									children: [workspaceId, t("exec.mode.removed")]
								}),
								options.workspaces.map((workspace) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: workspace.workspaceId,
									children: workspace.title
								}, workspace.workspaceId))
							]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: board_module_css_default.field,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.fieldLabel,
							children: t("new.agentPreset")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
							className: board_module_css_default.select,
							value: mode,
							disabled: pending,
							onChange: (event) => {
								controller.updateTask(task.id, { mode: event.target.value });
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: "",
									children: inheritPresetLabel(options.presets)
								}),
								!modeKnown && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
									value: mode,
									children: [mode, t("exec.mode.removed")]
								}),
								options.presets.map((preset) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
									value: preset.id,
									disabled: preset.broken !== void 0,
									children: [
										presetLabel(preset),
										preset.isDefault ? t("exec.mode.defaultSuffix") : "",
										preset.broken !== void 0 ? t("exec.mode.brokenSuffix") : ""
									]
								}, preset.id))
							]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: board_module_css_default.field,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.fieldLabel,
							children: t("new.permission")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
							className: board_module_css_default.select,
							value: permission,
							disabled: pending,
							onChange: (event) => {
								controller.updateTask(task.id, { permission: event.target.value === "" ? void 0 : event.target.value });
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: "",
								children: t("exec.permission.default")
							}), TASK_PERMISSIONS.map((id) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: id,
								children: t(`exec.permission.${id}`)
							}, id))]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: board_module_css_default.field,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: board_module_css_default.fieldLabel,
							children: t("new.model")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
							className: board_module_css_default.select,
							value: model,
							disabled: pending,
							onChange: (event) => {
								const next = event.target.value;
								const effort = reconcileReasoningEffort(models, next, reasoningEffort);
								controller.updateTask(task.id, {
									model: next,
									...effort === reasoningEffort ? {} : { reasoningEffort: effort }
								});
							},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: "",
									children: t("exec.model.default")
								}),
								!modelKnown && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
									value: model,
									children: [model, t("exec.model.unknown")]
								}),
								models.map((item) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: item.id,
									children: modelDisplayLabel(item)
								}, item.id))
							]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ReasoningEffortField, {
						models,
						modelId: model,
						value: reasoningEffort,
						pending,
						onChange: (effort) => {
							controller.updateTask(task.id, { reasoningEffort: effort });
						}
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(FoldSection, {
						title: t("detail.settings.run"),
						summary: advancedSummary,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: board_module_css_default.scheduleToggle,
							title: t("exec.reuseSessionHint"),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								type: "checkbox",
								checked: task.reuseSession === true,
								disabled: pending,
								onChange: (event) => {
									controller.updateTask(task.id, { reuseSession: event.target.checked });
								}
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("exec.reuseSession") })]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_module_css_default.detailMeta,
							children: t("exec.reuseSessionHint.short")
						})]
					})
				]
			});
		}
		/**
		* The scheduled-runs editor. A one-shot has one planned instant; a recurring
		* rule has a cron expression, an optional run cap, and a zone. The editor
		* shows the rule's own state (next target, run counter, stop/skip record) and
		* can cancel a future plan.
		*/
		function ScheduleSection({ controller, task, pending }) {
			const schedule = task.schedule;
			const hostTimeZone = controller.getSnapshot().host?.scheduler.timeZone;
			const [zone, setZone] = (0, react.useState)(schedule?.timeZone ?? "");
			const [mode, setMode] = (0, react.useState)(schedule?.mode ?? "cron");
			const [cron, setCron] = (0, react.useState)(schedule?.cron ?? "0 9 * * *");
			const [atText, setAtText] = (0, react.useState)(() => schedule?.at === void 0 ? defaultZonedInputValue(Date.now(), schedule?.timeZone ?? hostTimeZone) : zonedInputValue(schedule.at, schedule?.timeZone ?? hostTimeZone));
			const [maxRunsChoice, setMaxRunsChoice] = (0, react.useState)(() => runCapOption(schedule?.maxRuns));
			const [maxRunsText, setMaxRunsText] = (0, react.useState)(schedule?.maxRuns === void 0 ? "" : String(schedule.maxRuns));
			const [enabled, setEnabled] = (0, react.useState)(schedule?.enabled ?? false);
			const [nextRunAt, setNextRunAt] = (0, react.useState)(schedule?.nextRunAt);
			const [lastTriggeredAt, setLastTriggeredAt] = (0, react.useState)(schedule?.lastTriggeredAt);
			const [error, setError] = (0, react.useState)(void 0);
			const now = Date.now();
			(0, react.useEffect)(() => {
				setMode(schedule?.mode ?? "cron");
				setCron(schedule?.cron ?? "0 9 * * *");
				setZone(schedule?.timeZone ?? "");
				setAtText(schedule?.at === void 0 ? defaultZonedInputValue(Date.now(), schedule?.timeZone ?? hostTimeZone) : zonedInputValue(schedule.at, schedule?.timeZone ?? hostTimeZone));
				setMaxRunsChoice(runCapOption(schedule?.maxRuns));
				setMaxRunsText(schedule?.maxRuns === void 0 ? "" : String(schedule.maxRuns));
				setEnabled(schedule?.enabled ?? false);
				setNextRunAt(schedule?.nextRunAt);
				setLastTriggeredAt(schedule?.lastTriggeredAt);
				setError(void 0);
			}, [
				task.id,
				hostTimeZone,
				schedule?.mode,
				schedule?.enabled,
				schedule?.cron,
				schedule?.at,
				schedule?.timeZone,
				schedule?.nextRunAt,
				schedule?.lastTriggeredAt,
				schedule?.maxRuns
			]);
			/** Validate + persist the current cron text (Enter or blur). */
			const saveCron = (value) => {
				const trimmed = value.trim();
				setCron(trimmed);
				if (trimmed === "" || !isValidCron(trimmed)) {
					setError(t("detail.schedule.invalid"));
					return;
				}
				setError(void 0);
				controller.setSchedule(task.id, {
					mode: "cron",
					cron: trimmed
				});
			};
			/** Validate + persist the one-shot's planned instant. */
			const saveAt = (value) => {
				setAtText(value);
				const at = parseZonedInput(value, effectiveZone);
				if (at === void 0 || at <= now) {
					setError(t("detail.schedule.atInvalid"));
					return;
				}
				setError(void 0);
				controller.setSchedule(task.id, {
					mode: "once",
					at
				});
			};
			/** Switch the kind of plan, persisting a usable target for the new kind. */
			const changeMode = (next) => {
				if (next === "once") {
					const at = parseZonedInput(atText, effectiveZone);
					if (at === void 0 || at <= now) {
						setError(t("detail.schedule.atInvalid"));
						return;
					}
					setMode("once");
					setError(void 0);
					controller.setSchedule(task.id, {
						mode: "once",
						at
					});
					return;
				}
				const trimmed = cron.trim();
				if (trimmed === "" || !isValidCron(trimmed)) {
					setError(t("detail.schedule.invalid"));
					return;
				}
				setMode("cron");
				setError(void 0);
				controller.setSchedule(task.id, {
					mode: "cron",
					cron: trimmed
				});
			};
			/**
			* Change the rule's zone. `''` clears the stored zone, which is how a user
			* returns a rule to following the Host zone. A one-shot's instant is
			* absolute, so only its rendered wall clock follows the new zone; a cron
			* rule's wall clock itself moves with the zone.
			*/
			const changeZone = (value) => {
				setZone(value);
				setError(void 0);
				if (mode === "once" && schedule?.at !== void 0) {
					setAtText(zonedInputValue(schedule.at, value === "" ? hostTimeZone : value));
					controller.setSchedule(task.id, {
						mode: "once",
						timeZone: value === "" ? null : value
					});
					return;
				}
				controller.setSchedule(task.id, { timeZone: value === "" ? null : value });
			};
			/** Change the recurring rule's run cap (unlimited, a preset, or a custom value). */
			const applyMaxRuns = (choice) => {
				setMaxRunsChoice(choice);
				setError(void 0);
				if (choice === "unlimited") {
					controller.setSchedule(task.id, { maxRuns: null });
					return;
				}
				if (choice === "custom") {
					setMaxRunsText(schedule?.maxRuns === void 0 ? "" : String(schedule.maxRuns));
					return;
				}
				controller.setSchedule(task.id, { maxRuns: Number(choice) });
			};
			/** Persist a custom run cap; a non-positive or fractional value is refused. */
			const saveCustomMaxRuns = (value) => {
				setMaxRunsText(value);
				const parsed = Number(value.trim());
				if (value.trim() === "" || !Number.isInteger(parsed) || parsed < 1) {
					setError(t("detail.schedule.maxRunsInvalid"));
					return;
				}
				setError(void 0);
				controller.setSchedule(task.id, { maxRuns: parsed });
			};
			/** Arm/disarm the schedule (arming first persists the edited plan). */
			const toggleEnabled = (next) => {
				if (next && mode === "once") {
					const at = parseZonedInput(atText, effectiveZone);
					if (at === void 0 || at <= now) {
						setError(t("detail.schedule.atInvalid"));
						return;
					}
					setError(void 0);
					if (controller.setSchedule(task.id, {
						mode: "once",
						at,
						enabled: true
					}) && !controller.isHostBacked()) setEnabled(true);
					return;
				}
				const trimmed = cron.trim();
				if (next && (trimmed === "" || !isValidCron(trimmed))) {
					setError(t("detail.schedule.invalid"));
					return;
				}
				setError(void 0);
				if (controller.setSchedule(task.id, {
					enabled: next,
					...next && trimmed !== schedule?.cron ? { cron: trimmed } : {}
				}) && !controller.isHostBacked()) setEnabled(next);
			};
			/** Drop every future trigger without touching the card's execution history. */
			const cancelSchedule = () => {
				setError(void 0);
				if (controller.setSchedule(task.id, { enabled: false }) && !controller.isHostBacked()) setEnabled(false);
			};
			const applyPreset = (preset) => {
				if (preset === "") return;
				setCron(preset);
				setMode("cron");
				setError(void 0);
				controller.setSchedule(task.id, {
					mode: "cron",
					cron: preset
				});
			};
			const effectiveZone = zone === "" ? hostTimeZone : zone;
			const nextLabel = !enabled || nextRunAt === void 0 ? t("detail.schedule.notScheduled") : nextRunAt <= now ? t("detail.schedule.dueSoon") : nextRunLabel(nextRunAt, effectiveZone, formatHostTimestamp, now);
			const lastLabel = lastTriggeredAt === void 0 ? "—" : formatHostTimestamp(lastTriggeredAt, effectiveZone);
			const zones = zoneChoices(hostTimeZone, schedule?.timeZone);
			const budget = schedule === void 0 ? void 0 : budgetLabel(schedule);
			const ended = schedule === void 0 ? void 0 : endedLabel(schedule);
			const skipped = schedule === void 0 ? void 0 : skippedLabel(schedule);
			const plannedAt = mode === "once" ? parseZonedInput(atText, effectiveZone) : void 0;
			const planLabel = mode === "once" ? t("detail.schedule.summary.planOnce", { time: plannedAt === void 0 ? "—" : formatHostTimestamp(plannedAt, effectiveZone) }) : t("detail.schedule.summary.planCron", { cron: cron.trim() === "" ? "—" : cron.trim() });
			const scheduleHint = enabled && ended === void 0 ? t("detail.schedule.summary.onFull", {
				plan: planLabel,
				next: nextLabel
			}) : void 0;
			const scheduleSummary = ended !== void 0 ? t("detail.schedule.ended", { reason: ended }) : enabled ? t("detail.schedule.summary.on", { next: nextLabel }) : skipped !== void 0 ? t("detail.schedule.skipped", { reason: skipped }) : t("detail.schedule.summary.off");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(FoldSection, {
				title: t("detail.schedule"),
				summary: scheduleSummary,
				hint: scheduleHint,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: board_module_css_default.scheduleToggle,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							type: "checkbox",
							checked: enabled,
							disabled: pending,
							onChange: (event) => {
								toggleEnabled(event.target.checked);
							}
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.enable") })]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: board_module_css_default.scheduleZone,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.mode") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
							className: board_module_css_default.schedulePreset,
							value: mode,
							disabled: pending,
							"aria-label": t("detail.schedule.mode"),
							onChange: (event) => {
								changeMode(event.target.value);
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: "cron",
								children: t("detail.schedule.mode.cron")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: "once",
								children: t("detail.schedule.mode.once")
							})]
						})]
					}),
					mode === "once" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: board_module_css_default.scheduleZone,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.at") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
							className: board_module_css_default.input,
							type: "datetime-local",
							value: atText,
							disabled: pending,
							"aria-label": t("detail.schedule.at"),
							title: t("detail.schedule.atHint"),
							onChange: (event) => {
								setAtText(event.target.value);
								setError(void 0);
							},
							onBlur: () => {
								saveAt(atText);
							}
						})]
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: board_module_css_default.scheduleRow,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: `${board_module_css_default.input} ${board_module_css_default.scheduleInput}${error !== void 0 ? ` ${board_module_css_default.scheduleInputInvalid}` : ""}`,
								value: cron,
								disabled: pending,
								placeholder: "0 9 * * *",
								spellCheck: false,
								"aria-label": t("detail.schedule.cron"),
								onChange: (event) => {
									setCron(event.target.value);
									setError(void 0);
								},
								onBlur: () => {
									saveCron(cron);
								},
								onKeyDown: (event) => {
									if (event.key === "Enter") saveCron(cron);
								}
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
								className: board_module_css_default.schedulePreset,
								value: "",
								disabled: pending,
								"aria-label": t("detail.schedule.presets"),
								onChange: (event) => {
									applyPreset(event.target.value);
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
									value: "",
									children: [t("detail.schedule.presets"), "…"]
								}), SCHEDULE_PRESETS.map((preset) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: preset.cron,
									children: t(preset.label)
								}, preset.cron))]
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: board_module_css_default.scheduleZone,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.maxRuns") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
								className: board_module_css_default.schedulePreset,
								value: maxRunsChoice,
								disabled: pending,
								"aria-label": t("detail.schedule.maxRuns"),
								onChange: (event) => {
									applyMaxRuns(event.target.value);
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "unlimited",
										children: t("detail.schedule.maxRunsUnlimited")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "1",
										children: t("detail.schedule.maxRunsValue", { count: "1" })
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "2",
										children: t("detail.schedule.maxRunsValue", { count: "2" })
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
										value: "custom",
										children: t("detail.schedule.maxRunsCustom")
									})
								]
							})]
						}),
						maxRunsChoice === "custom" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
							className: board_module_css_default.scheduleZone,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.maxRuns") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
								className: board_module_css_default.input,
								type: "number",
								min: 1,
								step: 1,
								value: maxRunsText,
								disabled: pending,
								"aria-label": t("detail.schedule.maxRuns"),
								onChange: (event) => {
									setMaxRunsText(event.target.value);
								},
								onBlur: () => {
									saveCustomMaxRuns(maxRunsText);
								}
							})]
						})
					] }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
						className: board_module_css_default.scheduleZone,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("detail.schedule.timeZone") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
							className: board_module_css_default.schedulePreset,
							value: zone,
							disabled: pending,
							"aria-label": t("detail.schedule.timeZone"),
							title: mode === "once" ? t("detail.schedule.zoneOnceHint") : t("detail.schedule.timeZoneHint"),
							onChange: (event) => {
								changeZone(event.target.value);
							},
							children: zones.map((choice) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: choice.id,
								children: choice.label
							}, choice.id === "" ? "__host" : choice.id))
						})]
					}),
					error !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.formError,
						children: error
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: board_module_css_default.scheduleMeta,
						children: [
							t("detail.schedule.nextRun"),
							" ",
							nextLabel,
							" · ",
							t("detail.schedule.lastTriggered"),
							" ",
							lastLabel
						]
					}),
					budget !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.scheduleMeta,
						children: budget
					}),
					ended !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.scheduleMeta,
						children: ended
					}),
					ended === void 0 && skipped !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.scheduleMeta,
						children: skipped
					}),
					enabled && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: board_module_css_default.ghostButton,
						disabled: pending,
						onClick: cancelSchedule,
						children: t("detail.schedule.cancel")
					})
				]
			});
		}
		/**
		* The read-only note under the subtask list. A card with unfinished descendants
		* runs as ONE session — that card's own — which reads the subtasks and hands
		* them off in dependency order, so the note states what the run does instead of
		* promising a session per member. It counts the same members the run hands off
		* (`joinsCascadeRun` leaves a finished subtask alone, and an archived card never
		* runs at all), and stays a sentence: nothing here is a card field.
		*/
		function subtaskDispatchNote(task, tasks, maxSubtaskDepth) {
			const pending = descendantTasks(tasks, task.id, maxSubtaskDepth).filter((descendant) => descendant.archivedAt === void 0 && joinsCascadeRun(descendant, task.id));
			return pending.length > 0 ? t("detail.subtasks.runHint", { count: String(pending.length) }) : t("detail.subtasks.runHintSettled");
		}
		/**
		* The subtask block: the parent link, the direct subtasks with their status,
		* and the actions that grow or prune the tree. Every gate here mirrors the
		* Host lineage gate for affordance only; the Host re-checks the action.
		*/
		function SubtaskSection({ controller, task, pending, archived, snapshot }) {
			const [showAdd, setShowAdd] = (0, react.useState)(false);
			const [showLink, setShowLink] = (0, react.useState)(false);
			const addPresence = usePresence(showAdd);
			const linkPresence = usePresence(showLink);
			const tasks = snapshot.tasks;
			const parent = task.parentId === void 0 ? void 0 : tasks.find((candidate) => candidate.id === task.parentId);
			const children = directSubtasks(tasks, task.id);
			const limit = snapshot.host?.maxSubtaskDepth ?? 1;
			const canAddChild = taskDepth(tasks, task.id) + 1 <= limit;
			const editable = !archived && !pending;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: board_module_css_default.detailSection,
				"data-dsh-part": "subtasks",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("detail.subtasks") }),
					parent !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: board_module_css_default.detailText,
						children: [
							t("detail.parent"),
							":",
							" ",
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: board_module_css_default.linkButton,
								title: t("detail.parent.open"),
								onClick: () => {
									controller.openTask(parent.id);
								},
								children: parent.title
							})
						]
					}),
					children.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.detailText,
						children: t("detail.subtasks.empty")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
						className: board_module_css_default.subtaskList,
						children: children.map((child) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
							className: board_module_css_default.subtaskRow,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.linkButton,
									onClick: () => {
										controller.openTask(child.id);
									},
									children: child.title
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.statusBadge,
									"data-status": child.status,
									children: t(STATUS_KEY[child.status])
								}),
								!archived && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.linkButton,
									disabled: pending || hasOpenExecution(child),
									title: hasOpenExecution(child) ? t("detail.subtasks.runningLock") : void 0,
									onClick: () => {
										controller.setParent(child.id, null);
									},
									children: t("detail.subtasks.detach")
								})
							]
						}, child.id))
					}),
					children.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.detailText,
						children: subtaskDispatchNote(task, tasks, limit)
					}),
					!archived && (canAddChild ? controller.isHostBacked() ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: board_module_css_default.subtaskAddRow,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: board_module_css_default.ghostButton,
							disabled: !editable,
							onClick: () => {
								setShowAdd(true);
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconPlus, { size: 14 }), t("detail.subtasks.add")]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: board_module_css_default.ghostButton,
							disabled: !editable,
							onClick: () => {
								setShowLink(true);
							},
							children: t("detail.subtasks.link")
						})]
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.detailMeta,
						children: t("detail.subtasks.hostOnly")
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: board_module_css_default.detailMeta,
						children: t("detail.subtasks.depthLimit", { depth: String(limit) })
					})),
					addPresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(NewTaskModal, {
						controller,
						parentTask: task,
						phase: addPresence.phase,
						onClose: () => {
							setShowAdd(false);
						}
					}),
					linkPresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(LinkSubtaskModal, {
						controller,
						parent: task,
						phase: linkPresence.phase,
						onClose: () => {
							setShowLink(false);
						}
					})
				]
			});
		}
		/** Task detail overlay. */
		function TaskDetail({ controller, task, phase = "open" }) {
			const [confirmDelete, setConfirmDelete] = (0, react.useState)(false);
			const [showEdit, setShowEdit] = (0, react.useState)(false);
			const [showEditTags, setShowEditTags] = (0, react.useState)(false);
			const [showDuplicate, setShowDuplicate] = (0, react.useState)(false);
			const [latest, setLatest] = (0, react.useState)(task);
			(0, react.useEffect)(() => {
				setLatest(task);
			}, [task]);
			(0, react.useEffect)(() => {
				setShowEdit(false);
				setShowEditTags(false);
				setShowDuplicate(false);
			}, [task.id]);
			const current = latest;
			const seats = useTaskBoardSeats();
			const dispatch = (0, react.useCallback)((request) => controller.dispatchExtension(request), [controller]);
			const snapshot = controller.getSnapshot();
			const busy = hasOpenExecution(current);
			const archived = current.archivedAt !== void 0;
			const pending = snapshot.pendingTaskIds.includes(current.id);
			const transportError = snapshot.transportError;
			const timeZone = snapshot.host?.scheduler.timeZone;
			const permissionPending = requiresPermissionConfirmation(current, snapshot.host?.sessionDefaultPermission);
			const subtaskChildren = directSubtasks(snapshot.tasks, current.id);
			const subtaskDepthLimit = snapshot.host?.maxSubtaskDepth ?? 1;
			const dialog = useDialog(() => {
				controller.closeTask();
			}, phase);
			const editOpen = showEdit && !archived && canEditTaskContent(current);
			const tagsOpen = showEditTags && !archived && !busy;
			const duplicateOpen = showDuplicate && !archived;
			const confirmPresence = usePresence(confirmDelete);
			const editPresence = usePresence(editOpen);
			const tagsPresence = usePresence(tagsOpen);
			const duplicatePresence = usePresence(duplicateOpen);
			const latestExecution = current.executions[current.executions.length - 1];
			const historySummary = latestExecution === void 0 ? t("detail.noExecution") : t("detail.execution.summary", {
				count: String(current.executions.length),
				time: formatTime(latestExecution.endedAt ?? latestExecution.startedAt, timeZone),
				result: latestExecution.result === void 0 ? t("detail.result.running") : t(EXECUTION_RESULT_KEY[latestExecution.result])
			});
			const headerActions = [];
			if (!archived) {
				headerActions.push({
					key: "duplicate",
					label: current.executions.length === 0 ? t("detail.duplicate") : t("detail.duplicateAndEdit"),
					disabled: pending,
					onSelect: () => {
						setShowDuplicate(true);
					}
				});
				if (current.executions.length > 0 && !busy) headerActions.push({
					key: "editTags",
					label: t("detail.editTags"),
					disabled: pending,
					onSelect: () => {
						setShowEditTags(true);
					}
				});
				if (current.status === "done" || current.status === "failed") headerActions.push({
					key: "archive",
					label: t("detail.archive"),
					disabled: pending,
					onSelect: () => {
						controller.archiveTask(current.id);
					}
				});
			}
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: board_module_css_default.modalBackdrop,
				"data-state": phase,
				onMouseDown: dialog.onMouseDown,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						ref: dialog.attach,
						className: board_module_css_default.detail,
						role: "dialog",
						"aria-modal": "true",
						"aria-label": t("detail.title"),
						tabIndex: -1,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
								className: board_module_css_default.detailHeader,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
										className: board_module_css_default.detailTitle,
										children: current.title
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: board_module_css_default.statusBadge,
										"data-status": archived ? "archived" : current.status,
										children: archived ? t("board.archive") : t(STATUS_KEY[current.status])
									}),
									headerActions.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ActionMenu, {
										label: t("detail.more"),
										items: headerActions,
										disabled: pending
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.iconButton,
										"aria-label": t("detail.close"),
										title: t("detail.close"),
										onClick: () => {
											controller.closeTask();
										},
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconClose, { size: 16 })
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: board_module_css_default.detailBody,
								children: [transportError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: board_module_css_default.formError,
									children: [
										t("board.hostError", { error: transportError }),
										" ",
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: board_module_css_default.linkButton,
											onClick: () => {
												controller.retryHostSync();
											},
											children: t("board.retryHost")
										})
									]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: board_module_css_default.detailColumns,
									"data-detail-layout": "columns",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: board_module_css_default.detailColumn,
										"data-detail-column": "content",
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
												className: board_module_css_default.detailSection,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("detail.description") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ClampedMarkdown, { source: current.description !== "" ? current.description : "—" })]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
												className: board_module_css_default.detailSection,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("detail.prompt") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ClampedMarkdown, { source: current.prompt !== "" ? current.prompt : current.title })]
											}),
											current.tags !== void 0 && current.tags.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
												className: board_module_css_default.detailSection,
												"data-dsh-part": "tags",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("new.tags") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
													className: board_module_css_default.cardTags,
													children: current.tags.map((tag) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
														className: board_module_css_default.cardTag,
														"data-tag-tone": tagTone(tag.name),
														"data-dsh-part": "tag-badge",
														"data-tag-hint": tag.promptPrefix === void 0 ? void 0 : tag.promptPrefix,
														title: tag.promptPrefix === void 0 ? tag.name : tag.promptPrefix,
														children: tag.name
													}, tag.name))
												})]
											}),
											current.attachments !== void 0 && current.attachments.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
												className: board_module_css_default.detailSection,
												children: [
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("detail.attachments") }),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
														className: board_module_css_default.attachmentList,
														children: current.attachments.map((attachment) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
															className: board_module_css_default.attachmentRow,
															children: [attachment.kind === "image" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
																className: board_module_css_default.attachmentThumb,
																src: attachmentImageUrl(attachment.attachmentId),
																alt: attachment.name
															}) : null, /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
																className: board_module_css_default.attachmentName,
																children: [attachment.name, /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
																	className: board_module_css_default.attachmentMeta,
																	children: [
																		" ",
																		formatAttachmentBytes(attachment.bytes),
																		attachment.kind === "image" && attachment.width !== void 0 && attachment.height !== void 0 ? ` · ${attachment.width}×${attachment.height}` : ""
																	]
																})]
															})]
														}, attachment.attachmentId))
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.detailMeta,
														children: t("detail.attachments.removeHint")
													})
												]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SubtaskSection, {
												controller,
												task: current,
												pending,
												archived,
												snapshot
											}),
											current.freeze !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
												className: board_module_css_default.detailSection,
												"data-dsh-part": "freeze",
												children: [
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("detail.freeze") }),
													current.freeze.redacted === true && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.formError,
														children: t("detail.freeze.redacted")
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.detailText,
														children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("detail.freeze.goal") })
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
														className: board_module_css_default.promptBlock,
														children: current.freeze.goal
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.detailText,
														children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("detail.freeze.progress") })
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
														className: board_module_css_default.promptBlock,
														children: current.freeze.progress
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.detailText,
														children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("detail.freeze.next") })
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
														className: board_module_css_default.promptBlock,
														children: current.freeze.next
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.detailMeta,
														children: t("detail.freeze.frozenAt", { time: formatHostTimestamp(current.freeze.frozenAt, timeZone) })
													}),
													current.freeze.frozenBy !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.detailMeta,
														children: t("detail.freeze.frozenBy", { session: current.freeze.frozenBy })
													})
												]
											}),
											current.handover !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
												className: board_module_css_default.detailSection,
												"data-dsh-part": "handover",
												children: [
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("detail.handover") }),
													/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
														className: board_module_css_default.detailText,
														children: [
															t("new.workspace"),
															": ",
															current.handover.workspaceId ?? t("exec.workspace.recent"),
															" · ",
															t("new.agentPreset"),
															": ",
															current.handover.mode ?? t("exec.mode.inherit"),
															" · ",
															t("new.permission"),
															": ",
															current.handover.permission === void 0 ? t("exec.permission.default") : t(`exec.permission.${current.handover.permission}`)
														]
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.detailText,
														children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("detail.handover.references") })
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
														className: board_module_css_default.referenceList,
														children: current.handover.references.map((reference, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("li", {
															className: board_module_css_default.referenceRow,
															children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", { children: reference })
														}, `${reference}-${index}`))
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
														className: board_module_css_default.detailMeta,
														children: t("detail.handover.bundledAt", { time: formatHostTimestamp(current.handover.bundledAt, timeZone) })
													})
												]
											})
										]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: board_module_css_default.detailColumn,
										"data-detail-column": "execution",
										children: [
											permissionPending && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
												className: board_module_css_default.detailSection,
												"data-dsh-part": "permission-gate",
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: board_module_css_default.formError,
													children: t("detail.permissionPending", { permission: t(`exec.permission.${current.handover?.permission ?? current.permission}`) })
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
													type: "button",
													className: board_module_css_default.primaryButton,
													disabled: pending,
													onClick: () => {
														controller.confirmPermission(current.id);
													},
													children: t("detail.permissionConfirm")
												})]
											}),
											current.permissionConfirmedAt !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
												className: board_module_css_default.detailMeta,
												children: t("detail.permissionConfirmed", { time: formatHostTimestamp(current.permissionConfirmedAt, timeZone) })
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: board_module_css_default.detailFolds,
												children: [
													!archived && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExecutionSettingsSection, {
														controller,
														task: current,
														pending,
														executionOptions: snapshot.executionOptions
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
														className: board_module_css_default.detailSeat,
														children: seats.detailSection({
															task: current,
															dispatch
														})
													}),
													!archived && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ScheduleSection, {
														controller,
														task: current,
														pending
													}),
													/* @__PURE__ */ (0, react_jsx_runtime.jsx)(FoldSection, {
														title: t("detail.execution"),
														summary: historySummary,
														children: current.executions.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
															className: board_module_css_default.detailText,
															children: t("detail.noExecution")
														}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ExecutionLog, {
															executions: current.executions,
															timeZone,
															onOpenSession: (sessionId) => {
																controller.openSession(sessionId);
															}
														})
													})
												]
											}),
											!archived && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
												className: board_module_css_default.detailSection,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", { children: t("board.status") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ActionMenu, {
													label: t("detail.moveTo"),
													disabled: pending,
													items: MANUAL_STATUSES.map((status) => ({
														key: status,
														label: t(`status.move.${status}`),
														disabled: !canMoveTask(current, status),
														onSelect: () => {
															controller.moveTask(current.id, status);
														}
													}))
												})]
											})
										]
									})]
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("footer", {
								className: board_module_css_default.detailFooter,
								children: [
									!archived && pending && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: board_module_css_default.detailMeta,
										children: [t("board.pending"), "…"]
									}),
									!archived && canEditTaskContent(current) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.ghostButton,
										disabled: pending,
										onClick: () => {
											setShowEdit(true);
										},
										children: t("detail.edit")
									}),
									!archived && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.primaryButton,
										disabled: busy || pending,
										title: subtaskChildren.length > 0 ? subtaskDispatchNote(current, snapshot.tasks, subtaskDepthLimit) : void 0,
										onClick: () => {
											controller.rerunTask(current.id).then(() => {
												if (controller.getSnapshot().transportError === void 0) controller.closeTask();
											});
										},
										children: current.executions.length === 0 ? t("detail.run") : t("detail.rerun")
									}),
									archived && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.primaryButton,
										disabled: pending,
										onClick: () => {
											controller.restoreTask(current.id);
										},
										children: t("detail.restore")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: `${board_module_css_default.detailMeta} ${board_module_css_default.detailStamp}`,
										children: [
											t("board.created"),
											" ",
											formatTime(current.createdAt, timeZone),
											archived && ` · ${t("detail.archivedAt", { time: formatTime(current.archivedAt, timeZone) })}`
										]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.dangerButton,
										disabled: pending,
										onClick: () => {
											setConfirmDelete(true);
										},
										children: t("detail.delete")
									})
								]
							})
						]
					}),
					confirmPresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConfirmDialog, {
						title: t("delete.title"),
						message: t("delete.confirm", { name: current.title }),
						confirmLabel: t("delete.ok"),
						danger: true,
						phase: confirmPresence.phase,
						onCancel: () => {
							setConfirmDelete(false);
						},
						onConfirm: () => {
							setConfirmDelete(false);
							controller.deleteTask(current.id);
						}
					}),
					editPresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(EditTaskModal, {
						controller,
						task: current,
						phase: editPresence.phase,
						onClose: () => {
							setShowEdit(false);
						}
					}),
					tagsPresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(EditTagsModal, {
						controller,
						task: current,
						phase: tagsPresence.phase,
						onClose: () => {
							setShowEditTags(false);
						}
					}),
					duplicatePresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(NewTaskModal, {
						controller,
						initialTask: current,
						phase: duplicatePresence.phase,
						onClose: () => {
							setShowDuplicate(false);
						},
						onDuplicateSuccess: async (sourceId) => {
							await controller.archiveTask(sourceId);
							controller.closeTask();
						}
					})
				]
			});
		}
		/** Browser storage key for explicit source-fold overrides. */
		const SOURCE_GROUP_FOLDS_KEY = "dsh.taskBoard.sourceGroupFolds.v1";
		function compareText(left, right) {
			const a = left.toLowerCase();
			const b = right.toLowerCase();
			if (a < b) return -1;
			if (a > b) return 1;
			return left < right ? -1 : left > right ? 1 : 0;
		}
		/** Group cards in their incoming order, then sort provider groups by full label. */
		function groupTasksBySource(tasks, selectors) {
			const groups = /* @__PURE__ */ new Map();
			for (const task of tasks) {
				let source;
				for (const selector of selectors) try {
					const candidate = selector(task);
					if (candidate === void 0) continue;
					const id = candidate.id.trim();
					const label = candidate.label.trim();
					if (id === "" || label === "") continue;
					source = {
						id,
						label
					};
					break;
				} catch {}
				const group = source ?? {
					id: "local",
					label: ""
				};
				const bucket = groups.get(group.id) ?? {
					...group,
					items: [],
					local: source === void 0
				};
				bucket.items.push(task);
				groups.set(group.id, bucket);
			}
			return [...groups.values()].sort((left, right) => {
				if (left.local !== right.local) return left.local ? 1 : -1;
				return compareText(left.label, right.label) || compareText(left.id, right.id);
			});
		}
		/** Compound key keeps a fold choice scoped to one column/view and one source. */
		function sourceGroupFoldKey(view, sourceId) {
			return `${view}:${sourceId}`;
		}
		/** Read explicit overrides; malformed or unavailable storage falls back to defaults. */
		function readSourceGroupFolds(storage) {
			try {
				const raw = storage?.getItem(SOURCE_GROUP_FOLDS_KEY);
				if (raw === null || raw === void 0) return {};
				const parsed = JSON.parse(raw);
				if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
				const result = Object.create(null);
				for (const [key, value] of Object.entries(parsed)) if (key !== "" && typeof value === "boolean") result[key] = value;
				return result;
			} catch {
				return {};
			}
		}
		/** Persist overrides; a storage failure only loses the preference. */
		function writeSourceGroupFolds(storage, folds) {
			try {
				storage?.setItem(SOURCE_GROUP_FOLDS_KEY, JSON.stringify(folds));
			} catch {}
		}
		/** Search always reveals matches; otherwise an override beats the column default. */
		function isSourceGroupFolded(folds, view, sourceId, searchActive) {
			if (searchActive) return false;
			return folds[sourceGroupFoldKey(view, sourceId)] ?? view === "done";
		}
		/**
		* Collect every string leaf of an opaque extension payload. The board does not
		* interpret provider data, but a provider's identifiers and labels should stay
		* searchable from the board's own filter, so the leaf strings join the haystack.
		*/
		function collectSearchLeaves(value, out) {
			if (typeof value === "string") {
				out.push(value);
				return;
			}
			if (typeof value === "number" || typeof value === "boolean") {
				out.push(String(value));
				return;
			}
			if (Array.isArray(value)) {
				for (const item of value) collectSearchLeaves(item, out);
				return;
			}
			if (typeof value === "object" && value !== null) for (const nested of Object.values(value)) collectSearchLeaves(nested, out);
		}
		/**
		* Case-insensitive title/description/tag/freeze-snapshot/provider-payload match.
		*
		* A leading `#` is dropped from the needle. Providers render their own
		* identifiers with that prefix (`#1758`) and the board attaches no meaning to
		* it: stripping it keeps the identifier searchable exactly as it is written on
		* screen, without the board learning any provider's vocabulary.
		*/
		function matchesFilter(task, filter) {
			const query = filter.trim().toLowerCase();
			if (query === "") return true;
			const needle = query.startsWith("#") ? query.slice(1) : query;
			const haystacks = [
				task.title,
				task.description,
				...(task.tags ?? []).map((tag) => tag.name)
			];
			if (task.freeze !== void 0) haystacks.push(task.freeze.goal, task.freeze.progress, task.freeze.next);
			if (task.integrations !== void 0) {
				const leaves = [];
				collectSearchLeaves(task.integrations, leaves);
				haystacks.push(...leaves);
			}
			return haystacks.some((text) => text.toLowerCase().includes(needle));
		}
		/**
		* Whether a task carries every selected label (issue #1521). Multi-select is
		* conjunctive: adding a label narrows the board instead of widening it, which
		* is the only reading that keeps "工作" selected from dragging unrelated cards
		* back in when a second label is added.
		*/
		function matchesTagFilter(task, selected) {
			if (selected.length === 0) return true;
			const names = new Set((task.tags ?? []).map((tag) => tag.name));
			return selected.every((name) => names.has(name));
		}
		/**
		* Memoized per-card adapter: with a stable `onOpen` from the board and an
		* immutable task record (only the changed card gets a new object ref), a card
		* re-renders only when its own task changes — not when a sibling card status,
		* the filter, or the selection moves.
		*/
		const MemoTaskCard = (0, react.memo)(function MemoTaskCard({ task, pending, timeZone, onOpen, onOpenSession, compact, subtaskCount, isSubtask, subtasksDone, subtasksRunning, subtasksFailed }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskCard, {
				task,
				pending,
				timeZone,
				onClick: (0, react.useCallback)(() => {
					onOpen(task.id);
				}, [task.id, onOpen]),
				onOpenSession,
				compact,
				subtaskCount,
				isSubtask,
				subtasksDone,
				subtasksRunning,
				subtasksFailed
			});
		});
		/** Settled columns whose cards group by recency and fold the oldest group. */
		const GROUPED_COLUMNS = /* @__PURE__ */ new Set(["done", "failed"]);
		/** Column key of the archive view in the fold-open set. */
		const ARCHIVE_COLUMN = "archived";
		/** Board component; subscribes to the controller snapshot. */
		function TaskBoard({ controller }) {
			const [snapshot, setSnapshot] = (0, react.useState)(controller.getSnapshot());
			(0, react.useEffect)(() => controller.subscribe(() => setSnapshot(controller.getSnapshot())), [controller]);
			const [filter, setFilter] = (0, react.useState)("");
			const [tagFilter, setTagFilter] = (0, react.useState)([]);
			const [hideSubtasks, setHideSubtasks] = (0, react.useState)(true);
			const [compactColumns, setCompactColumns] = (0, react.useState)(() => readCompactColumns(globalThis.localStorage));
			const [sourceFolds, setSourceFolds] = (0, react.useState)(() => readSourceGroupFolds(globalThis.localStorage));
			const [unfolded, setUnfolded] = (0, react.useState)([]);
			const [showNew, setShowNew] = (0, react.useState)(false);
			const [showTagManager, setShowTagManager] = (0, react.useState)(false);
			const [projectId, setProjectId] = (0, react.useState)("");
			const [showNewProject, setShowNewProject] = (0, react.useState)(false);
			const [newProjectPath, setNewProjectPath] = (0, react.useState)("");
			const [newProjectError, setNewProjectError] = (0, react.useState)(void 0);
			const [newProjectPending, setNewProjectPending] = (0, react.useState)(false);
			const selected = selectedTaskOf(snapshot);
			const archiveView = snapshot.archiveView;
			const detailPresence = usePresence(selected !== void 0);
			const lastDetail = (0, react.useRef)(void 0);
			(0, react.useEffect)(() => {
				if (selected !== void 0) lastDetail.current = selected;
			}, [selected]);
			const detailTask = selected ?? lastDetail.current;
			const newTaskPresence = usePresence(showNew);
			const tagManagerPresence = usePresence(showTagManager);
			const knownTags = collectKnownTags(snapshot.tasks);
			const onBoard = snapshot.tasks.filter((task) => {
				if (task.hidden === true) return false;
				if (!(snapshot.visibility ?? []).every((predicate) => predicate(task))) return false;
				return archiveView ? task.archivedAt !== void 0 : task.archivedAt === void 0;
			});
			const subtaskCounts = /* @__PURE__ */ new Map();
			const subtaskRollup = /* @__PURE__ */ new Map();
			for (const task of onBoard) {
				if (task.parentId === void 0) continue;
				subtaskCounts.set(task.parentId, (subtaskCounts.get(task.parentId) ?? 0) + 1);
				const rollup = subtaskRollup.get(task.parentId) ?? {
					done: 0,
					running: 0,
					failed: 0
				};
				if (hasOpenExecution(task)) rollup.running += 1;
				else if (task.status === "done") rollup.done += 1;
				else if (task.status === "failed") rollup.failed += 1;
				subtaskRollup.set(task.parentId, rollup);
			}
			const hasSubtasks = subtaskCounts.size > 0;
			const searchActive = filter.trim() !== "" || tagFilter.length > 0;
			const hidingSubtasks = hideSubtasks && !searchActive;
			const visible = onBoard.filter((task) => (projectId === "" || task.workspaceId === projectId) && (!hidingSubtasks || task.parentId === void 0) && matchesFilter(task, filter) && matchesTagFilter(task, tagFilter));
			const projects = snapshot.executionOptions.workspaces;
			const canCreateProject = snapshot.canCreateWorkspace === true;
			const submitNewProject = async () => {
				const path = newProjectPath.trim();
				if (path === "") return;
				setNewProjectPending(true);
				setNewProjectError(void 0);
				try {
					const created = await controller.createWorkspace(path);
					setProjectId(created.workspaceId);
					setShowNewProject(false);
					setNewProjectPath("");
				} catch (error) {
					setNewProjectError(error instanceof Error ? error.message : String(error));
				} finally {
					setNewProjectPending(false);
				}
			};
			const toggleTag = (0, react.useCallback)((name) => {
				setTagFilter((current) => current.includes(name) ? current.filter((entry) => entry !== name) : [...current, name]);
			}, []);
			const openTask = (0, react.useCallback)((id) => {
				controller.openTask(id);
			}, [controller]);
			const openSession = (0, react.useCallback)((sessionId) => {
				controller.openSession(sessionId);
			}, [controller]);
			const toggleCompact = (0, react.useCallback)((status) => {
				setCompactColumns((current) => {
					const next = current.includes(status) ? current.filter((entry) => entry !== status) : [...current, status];
					writeCompactColumns(globalThis.localStorage, next);
					return next;
				});
			}, []);
			const timeZone = snapshot.host?.scheduler.timeZone;
			const now = Date.now();
			const renderCard = (task, compact) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(MemoTaskCard, {
				task,
				pending: snapshot.pendingTaskIds.includes(task.id),
				timeZone,
				onOpen: openTask,
				onOpenSession: openSession,
				compact,
				subtaskCount: subtaskCounts.get(task.id) ?? 0,
				isSubtask: task.parentId !== void 0,
				subtasksDone: subtaskRollup.get(task.id)?.done ?? 0,
				subtasksRunning: subtaskRollup.get(task.id)?.running ?? 0,
				subtasksFailed: subtaskRollup.get(task.id)?.failed ?? 0
			}, task.id);
			/**
			* Recency groups nested inside one source group. The fold key includes the
			* source, so expanding one repository's earlier cards opens no other group's.
			*/
			const renderRecencyGroups = (foldScope, tasks, compact, archived) => {
				const buckets = groupByRecency(tasks, (task) => cardTimeline(task, archived).at, now, timeZone);
				const foldable = !searchActive && tasks.length > 30 && buckets.length > 1;
				const open = unfolded.includes(foldScope);
				return buckets.map((bucket) => {
					const folded = foldable && bucket.group === buckets[buckets.length - 1].group && !open;
					return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: board_module_css_default.cardGroup,
						"data-dsh-part": "card-group",
						"data-group": bucket.group,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: board_module_css_default.cardGroupHeader,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t(RECENCY_KEY[bucket.group]) }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.cardGroupCount,
									children: bucket.items.length
								}),
								foldable && bucket.group === buckets[buckets.length - 1].group && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.linkButton,
									"data-dsh-part": "card-group-toggle",
									"aria-expanded": !folded,
									onClick: () => {
										setUnfolded((current) => current.includes(foldScope) ? current.filter((entry) => entry !== foldScope) : [...current, foldScope]);
									},
									children: folded ? t("board.group.expand", { count: String(bucket.items.length) }) : t("board.group.collapse")
								})
							]
						}), !folded && bucket.items.map((task) => renderCard(task, compact))]
					}, bucket.group);
				});
			};
			/** Every column and the archive first split by provider-owned source. */
			const renderSourceGroups = (view, tasks, compact, archived) => {
				const recency = archived || GROUPED_COLUMNS.has(view);
				return groupTasksBySource(tasks, snapshot.grouping ?? []).map((bucket) => {
					const foldKey = sourceGroupFoldKey(view, bucket.id);
					const folded = isSourceGroupFolded(sourceFolds, view, bucket.id, searchActive);
					const label = bucket.local ? t("board.source.local") : bucket.label;
					return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: `${board_module_css_default.cardGroup} ${board_module_css_default.sourceGroup}`,
						"data-dsh-part": "card-group",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: `${board_module_css_default.cardGroupHeader} ${board_module_css_default.sourceGroupHeader}`,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.sourceGroupLabel,
									children: label
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.cardGroupCount,
									children: bucket.items.length
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.linkButton,
									"data-dsh-part": "card-group-toggle",
									"aria-expanded": !folded,
									disabled: searchActive,
									onClick: () => {
										setSourceFolds((current) => {
											const next = {
												...current,
												[foldKey]: !isSourceGroupFolded(current, view, bucket.id, false)
											};
											writeSourceGroupFolds(globalThis.localStorage, next);
											return next;
										});
									},
									children: folded ? t("board.group.expand", { count: String(bucket.items.length) }) : t("board.group.collapse")
								})
							]
						}), !folded && (recency ? renderRecencyGroups(foldKey, bucket.items, compact, archived) : bucket.items.map((task) => renderCard(task, compact)))]
					}, bucket.id);
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: board_module_css_default.board,
				"data-dsh-taskboard-board": "",
				"data-dsh-plugin": "task-board",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
						className: board_module_css_default.boardHeader,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: `${board_module_css_default.ghostButton} ${board_module_css_default.backButton}`,
								"data-dsh-center-view-back": "",
								"aria-label": t("board.close"),
								onClick: () => {
									controller.closeBoard();
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconChevronLeft, { size: 15 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("board.close") })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
								className: board_module_css_default.boardTitle,
								children: t("board.title")
							}),
							snapshot.host !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: board_module_css_default.detailMeta,
								children: t("board.hostMeta", {
									revision: String(snapshot.host.revision),
									timeZone: snapshot.host.scheduler.timeZone
								})
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: board_module_css_default.boardTools,
								children: [
									(projects.length > 0 || canCreateProject) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
										className: board_module_css_default.projectFilter,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: board_module_css_default.projectFilterLabel,
											children: t("board.project")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
											className: board_module_css_default.select,
											"data-dsh-part": "project-filter",
											value: projectId,
											"aria-label": t("board.project"),
											onChange: (event) => {
												const value = event.target.value;
												if (value === "__dsh_new_project__") {
													setNewProjectError(void 0);
													setShowNewProject(true);
													return;
												}
												setProjectId(value);
											},
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
													value: "",
													children: t("board.projectAll")
												}),
												projects.map((project) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
													value: project.workspaceId,
													children: project.title
												}, project.workspaceId)),
												canCreateProject && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
													value: "__dsh_new_project__",
													children: t("board.projectNew")
												})
											]
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: board_module_css_default.search,
										type: "search",
										placeholder: t("board.search"),
										value: filter,
										onChange: (event) => {
											setFilter(event.target.value);
										},
										"aria-label": t("board.search")
									}),
									hasSubtasks && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.ghostButton,
										"data-dsh-part": "subtask-filter",
										"data-active": hidingSubtasks ? "true" : void 0,
										"aria-pressed": hidingSubtasks,
										title: t("board.subtaskFilterHint"),
										onClick: () => {
											setHideSubtasks((value) => !value);
										},
										children: hidingSubtasks ? t("board.showSubtasks") : t("board.hideSubtasks")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: board_module_css_default.ghostButton,
										"data-active": archiveView ? "true" : void 0,
										"aria-pressed": archiveView,
										onClick: () => {
											controller.toggleArchiveView();
										},
										children: archiveView ? t("board.backToBoard") : t("board.archiveView", { count: String(snapshot.tasks.filter((task) => task.archivedAt !== void 0).length) })
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
										type: "button",
										className: board_module_css_default.primaryButton,
										onClick: () => {
											setShowNew(true);
										},
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconPlus, { size: 15 }), t("board.new")]
									})
								]
							})
						]
					}),
					showNewProject && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: board_module_css_default.projectDialog,
						"data-dsh-part": "project-dialog",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
								className: board_module_css_default.field,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.fieldLabel,
									children: t("board.projectNewPath")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
									className: board_module_css_default.input,
									value: newProjectPath,
									placeholder: t("board.projectNewPathPlaceholder"),
									spellCheck: false,
									onChange: (event) => {
										setNewProjectPath(event.target.value);
										setNewProjectError(void 0);
									}
								})]
							}),
							newProjectError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: board_module_css_default.formError,
								children: t("board.projectCreateFailed", { error: newProjectError })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: board_module_css_default.projectDialogActions,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.ghostButton,
									onClick: () => {
										setShowNewProject(false);
										setNewProjectError(void 0);
									},
									children: t("new.cancel")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.primaryButton,
									disabled: newProjectPending || newProjectPath.trim() === "",
									onClick: () => {
										submitNewProject();
									},
									children: t("board.projectCreate")
								})]
							})
						]
					}),
					!archiveView && knownTags.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: board_module_css_default.tagFilter,
						"data-dsh-part": "tag-filter",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: board_module_css_default.tagFilterLabel,
								children: t("board.tagFilter")
							}),
							knownTags.map((tag) => {
								const active = tagFilter.includes(tag.name);
								return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: board_module_css_default.tagChip,
									"data-dsh-part": "tag-chip",
									"data-tag-tone": tagTone(tag.name),
									"data-active": active ? "true" : void 0,
									"aria-pressed": active,
									title: tag.promptPrefix === void 0 ? tag.name : tag.promptPrefix,
									onClick: () => {
										toggleTag(tag.name);
									},
									children: tag.name
								}, tag.name);
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: board_module_css_default.linkButton,
								"data-dsh-part": "tag-manage",
								onClick: () => {
									setShowTagManager(true);
								},
								children: t("board.tagManage")
							}),
							tagFilter.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: board_module_css_default.linkButton,
								onClick: () => {
									setTagFilter([]);
								},
								children: t("board.tagFilterClear")
							})
						]
					}),
					snapshot.transportError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: board_module_css_default.formError,
						children: [
							t("board.hostError", { error: snapshot.transportError }),
							" ",
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: board_module_css_default.linkButton,
								onClick: () => {
									controller.retryHostSync();
								},
								children: t("board.retryHost")
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: board_module_css_default.columns,
						children: archiveView ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
							className: board_module_css_default.column,
							"data-status": "archived",
							"data-dsh-part": "column",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
								className: board_module_css_default.columnHeader,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
									className: board_module_css_default.columnTitle,
									children: t("board.archive")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: board_module_css_default.columnCount,
									children: visible.length
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: board_module_css_default.cards,
								children: [renderSourceGroups(ARCHIVE_COLUMN, visible, false, true), visible.length === 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: board_module_css_default.columnEmpty,
									children: tagFilter.length > 0 ? t("board.tagEmpty") : t("archive.empty")
								})]
							})]
						}) : COLUMNS.map((column) => {
							const tasks = visible.filter((task) => task.status === column.status);
							const isManualDropTarget = MANUAL_STATUSES.includes(column.status);
							const compact = compactColumns.includes(column.status);
							return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
								className: board_module_css_default.column,
								"data-status": column.status,
								"data-dsh-part": "column",
								onDragOver: isManualDropTarget ? (event) => {
									event.preventDefault();
									event.dataTransfer.dropEffect = "move";
								} : void 0,
								onDrop: isManualDropTarget ? (event) => {
									event.preventDefault();
									const taskId = event.dataTransfer.getData("text/plain");
									if (!taskId) return;
									const dropped = snapshot.tasks.find((t) => t.id === taskId);
									if (dropped && canMoveTask(dropped, column.status)) controller.moveTask(taskId, column.status);
								} : void 0,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("header", {
									className: board_module_css_default.columnHeader,
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: board_module_css_default.statusDot,
											"data-status": column.status,
											"aria-hidden": "true"
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
											className: board_module_css_default.columnTitle,
											children: t(STATUS_KEY[column.status])
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: board_module_css_default.columnCount,
											children: tasks.length
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: board_module_css_default.densityToggle,
											"data-dsh-part": "density-toggle",
											"data-active": compact ? "true" : void 0,
											"aria-pressed": compact,
											title: compact ? t("board.density.comfortable") : t("board.density.compact"),
											"aria-label": compact ? t("board.density.comfortable") : t("board.density.compact"),
											onClick: () => {
												toggleCompact(column.status);
											},
											children: compact ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconExpandRows, { size: 13 }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(IconCompactRows, { size: 13 })
										})
									]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: board_module_css_default.cards,
									children: [renderSourceGroups(column.status, tasks, compact, false), tasks.length === 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: board_module_css_default.columnEmpty,
										children: tagFilter.length > 0 ? t("board.tagEmpty") : t("board.empty")
									})]
								})]
							}, column.status);
						})
					}),
					detailTask !== void 0 && detailPresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskDetail, {
						controller,
						task: detailTask,
						phase: detailPresence.phase
					}),
					newTaskPresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(NewTaskModal, {
						controller,
						...projectId === "" ? {} : { defaultWorkspaceId: projectId },
						onClose: () => {
							setShowNew(false);
						},
						phase: newTaskPresence.phase
					}),
					tagManagerPresence.mounted && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TagManagerModal, {
						controller,
						onClose: () => {
							setShowTagManager(false);
						},
						phase: tagManagerPresence.phase
					})
				]
			});
		}
		//#endregion
		//#region src/client/native-panel.tsx
		/**
		* Native panel registration for the task board.
		*
		* The board is an official-style center-column panel, not a DOM takeover: it
		* contributes a row into the sidebar shell's own global panel list
		* (`sidebar.panellist`) and its page into the layout's keyed `main` slot. The
		* shell then owns the row box, the label, the active highlight, the collapsed
		* rail, the panel switch and the window-chrome interplay exactly as it does for
		* the shipped Plugins and Schedule pages, so the board renders through the same
		* container the desktop application's Plugins page uses.
		*
		* Both registrations go through `ctx.slots.inject`, which fires only once the
		* owning shell entry has declared the seat: load order between this plugin and
		* ui-layout / ui-sidebar therefore does not matter, and neither does a shell
		* that cannot serve the seats (the callback simply never runs).
		*
		* @module @linxin666/dsh-client-ui-task-board/client
		*/
		/** Row order among the shell's global panel rows (Plugins is 0, Schedule 10). */
		const PANEL_ORDER = 20;
		/**
		* The sidebar row glyph the shell asks for at its own size and active state.
		* The shell owns the button, label, tooltip and rail geometry; this component
		* draws only the glyph, like every other panel row.
		*
		* The glyph carries `data-dsh-panel-entry` because it is the only DOM the
		* panel's own code owns inside that shell-owned row: the L2 contract (skins)
		* resolves which row belongs to which plugin through it, since the shell
		* stamps no per-entry hook of its own (see contracts/semantic-attrs-v1.md).
		* @param props - the shell's icon share: square edge and selection state.
		* @returns the decorative board glyph.
		*/
		function TaskBoardPanelIcon({ size }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				"data-dsh-panel-entry": TASK_BOARD_PANEL_ID,
				viewBox: "0 0 16 16",
				width: size,
				height: size,
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1.3",
				strokeLinecap: "round",
				strokeLinejoin: "round",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: "2",
					y: "2.5",
					width: "12",
					height: "11",
					rx: "1.5"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", { d: "M2 6.5h12M6.5 6.5v7" })]
			});
		}
		/**
		* The main-slot page. The layout mounts it only while the board is the selected
		* panel, so the conversation keeps the center column untouched the rest of the
		* time; the wrapper carries the pinned `data-dsh-taskboard-view` semantic
		* anchor (L2 contract, skins) and the container query context the board's
		* responsive rules read.
		* @param props - the framework main-slot share plus this entry's injected face.
		* @returns the board page.
		*/
		function TaskBoardPanel({ controller, renderSlot }) {
			const seats = (0, react.useMemo)(() => seatsFromRenderSlot(renderSlot), [renderSlot]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: board_module_css_default.panel,
				"data-dsh-taskboard-view": "",
				"data-dsh-plugin": "task-board",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskBoardSeatsProvider, {
					value: seats,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(TaskBoard, { controller })
				})
			});
		}
		/**
		* Register the board's sidebar row and center-column page.
		*
		* Both seats are declared by shell plugins this package does not depend on at
		* runtime, so each registration is wrapped in `ctx.slots.inject`: the callback
		* runs only after the owning entry declares the seat, and a shell that never
		* declares it leaves the board simply absent instead of failing boot.
		* @param ctx - client root context (services: slots).
		* @param controller - the board controller the page and the row drive.
		* @returns disposer releasing both registrations.
		*/
		function registerTaskBoardPanel(ctx, controller) {
			const slots = ctx.slots;
			const disposers = [];
			disposers.push(slots.inject("sidebar.panellist", () => slots.register({
				name: "sidebar.panellist",
				id: TASK_BOARD_PANEL_ID,
				order: PANEL_ORDER,
				label: () => t("entry.label")
			}, TaskBoardPanelIcon)));
			disposers.push(slots.inject("main", () => slots.register({
				name: "main",
				key: TASK_BOARD_PANEL_ID,
				children: {
					"task-board.detail.section": {
						kind: "list",
						scope: "root"
					},
					"task-board.card.decoration": {
						kind: "list",
						scope: "root"
					},
					"task-board.compose.section": {
						kind: "list",
						scope: "root"
					}
				},
				inject: () => ({ controller })
			}, TaskBoardPanel)));
			return () => {
				for (const dispose of disposers.splice(0)) dispose();
			};
		}
		//#endregion
		//#region src/core/model-catalog.ts
		/** Split a qualified `provider/model` route; undefined when it is not one. */
		function parseModelRoute(qualified) {
			const raw = qualified?.trim() ?? "";
			if (raw === "") return void 0;
			const slash = raw.indexOf("/");
			if (slash <= 0 || slash === raw.length - 1) return void 0;
			const provider = raw.slice(0, slash).trim();
			const model = raw.slice(slash + 1).trim();
			if (provider === "" || model === "") return void 0;
			return {
				provider,
				model
			};
		}
		//#endregion
		//#region \0dsh-css:packages/dsh-task-board/src/client/settings-card.module.css.mjs
		var settings_card_module_css_default = {
			"badge": "Jh0q7G_badge",
			"badges": "Jh0q7G_badges",
			"body": "Jh0q7G_body",
			"card": "Jh0q7G_card",
			"cardNested": "Jh0q7G_cardNested",
			"cardOpen": "Jh0q7G_cardOpen",
			"chevron": "Jh0q7G_chevron",
			"chevronOpen": "Jh0q7G_chevronOpen",
			"control": "Jh0q7G_control",
			"description": "Jh0q7G_description",
			"disclosure": "Jh0q7G_disclosure",
			"failed": "Jh0q7G_failed",
			"field": "Jh0q7G_field",
			"head": "Jh0q7G_head",
			"headText": "Jh0q7G_headText",
			"header": "Jh0q7G_header",
			"headerAction": "Jh0q7G_headerAction",
			"headerStatic": "Jh0q7G_headerStatic",
			"hint": "Jh0q7G_hint",
			"input": "Jh0q7G_input",
			"inputInvalid": "Jh0q7G_inputInvalid",
			"invalid": "Jh0q7G_invalid",
			"label": "Jh0q7G_label",
			"mark": "Jh0q7G_mark",
			"name": "Jh0q7G_name",
			"notExposed": "Jh0q7G_notExposed",
			"rangeAnchor": "Jh0q7G_rangeAnchor",
			"rangeBubble": "Jh0q7G_rangeBubble",
			"rangeEnds": "Jh0q7G_rangeEnds",
			"rangeSlider": "Jh0q7G_rangeSlider",
			"readOnly": "Jh0q7G_readOnly",
			"reset": "Jh0q7G_reset",
			"segment": "Jh0q7G_segment",
			"segmentGroup": "Jh0q7G_segmentGroup",
			"select": "Jh0q7G_select",
			"selectButton": "Jh0q7G_selectButton",
			"selectChevron": "Jh0q7G_selectChevron",
			"selectChevronOpen": "Jh0q7G_selectChevronOpen",
			"selectLabel": "Jh0q7G_selectLabel",
			"selectOption": "Jh0q7G_selectOption",
			"selectOptionActive": "Jh0q7G_selectOptionActive",
			"selectOptionSelected": "Jh0q7G_selectOptionSelected",
			"selectPopup": "Jh0q7G_selectPopup",
			"selectPopupClose": "Jh0q7G_selectPopupClose",
			"selectPopupOpen": "Jh0q7G_selectPopupOpen",
			"selectWrap": "Jh0q7G_selectWrap",
			"settings-card": "Jh0q7G_settings-card",
			"toggle": "Jh0q7G_toggle",
			"toggle-off": "Jh0q7G_toggle-off",
			"toggle-on": "Jh0q7G_toggle-on",
			"toggleThumb": "Jh0q7G_toggleThumb",
			"toggleTrack": "Jh0q7G_toggleTrack"
		};
		//#endregion
		//#region src/client/CardDefaultPresetField.tsx
		/**
		* Render the default-preset select.
		* @param props - the field contract and the roster to list.
		* @returns the field.
		*/
		function CardDefaultPresetField(props) {
			const presets = props.presets;
			const rows = presetChoiceRows(presets ?? []);
			const unlisted = props.text !== "" && presets !== void 0 && !presets.some((preset) => preset.id === props.text);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: settings_card_module_css_default.field,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: settings_card_module_css_default.head,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
							className: settings_card_module_css_default.label,
							htmlFor: props.id,
							children: props.label
						}), props.overridden ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: settings_card_module_css_default.badges,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: settings_card_module_css_default.badge,
								children: props.overriddenLabel
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: settings_card_module_css_default.reset,
								disabled: props.disabled,
								onClick: props.onReset,
								children: props.resetLabel
							})]
						}) : null]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
						id: props.id,
						className: settings_card_module_css_default.select,
						value: props.text,
						disabled: props.disabled,
						"aria-invalid": props.invalid || void 0,
						onChange: (event) => {
							props.onEdit(event.target.value);
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
								value: "",
								children: inheritPresetLabel(presets ?? [])
							}),
							unlisted ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
								value: props.text,
								children: [props.text, t("exec.mode.removed")]
							}) : null,
							rows.builtin.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("optgroup", {
								label: t("exec.mode.builtinGroup"),
								children: rows.builtin.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: row.id,
									disabled: row.disabled,
									children: row.label
								}, row.id))
							}) : null,
							rows.custom.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("optgroup", {
								label: t("exec.mode.customGroup"),
								children: rows.custom.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
									value: row.id,
									disabled: row.disabled,
									children: row.label
								}, row.id))
							}) : null
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: props.invalid ? settings_card_module_css_default.invalid : settings_card_module_css_default.hint,
						title: props.hintTitle,
						children: props.invalid ? props.invalidLabel : props.hint
					})
				]
			});
		}
		//#endregion
		//#region src/client/RangeBubble.tsx
		/**
		* Coarse adjustment for a bounded number: resting the pointer on the control
		* (or moving focus into it) raises a small bubble holding a slider across the
		* field's whole range, so a large change is one drag instead of many presses
		* or a retyped value. The control itself stays the precise entry.
		*
		* The bubble belongs to the anchor's subtree, so moving from the control onto
		* the bubble never counts as leaving. It opens after a short rest and closes a
		* moment after the pointer and focus have both gone, so crossing the control
		* on the way elsewhere does not flash it. While a drag is in progress the
		* bubble stays put even if the pointer strays off it.
		*
		* Dragging reports each value through `onInput`, so the field shows it live;
		* releasing the thumb, or a key press on it, reports `onCommit` once. The
		* bubble opens on the side of the control that has room inside the nearest
		* scrolling ancestor, so a row near the top of a settings page does not hang
		* its bubble under the page edge.
		*/
		/** Rest on the control before the bubble opens. */
		const OPEN_DELAY_MS = 220;
		/** Grace after pointer and focus have left before the bubble closes. */
		const CLOSE_DELAY_MS = 200;
		/** Room the bubble needs between the control and the scroller's edge. */
		const BUBBLE_ROOM_PX = 64;
		/** The nearest ancestor that scrolls vertically, or the viewport's root. */
		function scroller(node) {
			for (let parent = node.parentElement; parent !== null; parent = parent.parentElement) {
				const overflow = getComputedStyle(parent).overflowY;
				if (overflow === "auto" || overflow === "scroll") return parent;
			}
			return node.ownerDocument.documentElement;
		}
		/**
		* Render the control with its coarse-adjustment bubble.
		* @param props - the range, the value and the two report callbacks.
		* @returns the anchor holding the control and the bubble.
		*/
		function RangeBubble(props) {
			const { min, max, step, disabled = false } = props;
			const [open, setOpen] = (0, react.useState)(false);
			const [side, setSide] = (0, react.useState)("above");
			const [live, setLive] = (0, react.useState)(null);
			const anchorRef = (0, react.useRef)(null);
			const timer = (0, react.useRef)(void 0);
			const hovered = (0, react.useRef)(false);
			const focused = (0, react.useRef)(false);
			const dragging = (0, react.useRef)(false);
			(0, react.useEffect)(() => () => {
				clearTimeout(timer.current);
			}, []);
			(0, react.useEffect)(() => {
				if (disabled) {
					clearTimeout(timer.current);
					setOpen(false);
				}
			}, [disabled]);
			const show = () => {
				const anchor = anchorRef.current;
				if (anchor !== null) {
					const room = anchor.getBoundingClientRect().top - scroller(anchor).getBoundingClientRect().top;
					setSide(room >= BUBBLE_ROOM_PX ? "above" : "below");
				}
				setOpen(true);
			};
			const schedule = () => {
				clearTimeout(timer.current);
				if (disabled) return;
				if (hovered.current || focused.current || dragging.current) {
					if (!open) timer.current = setTimeout(show, focused.current ? 0 : OPEN_DELAY_MS);
					return;
				}
				timer.current = setTimeout(() => {
					setOpen(false);
				}, CLOSE_DELAY_MS);
			};
			const commit = (value) => {
				dragging.current = false;
				setLive(null);
				props.onCommit(value);
				schedule();
			};
			const onChange = (event) => {
				const value = Number(event.target.value);
				setLive(value);
				props.onInput(value);
			};
			const onKeyUp = (event) => {
				if (live !== null) commit(live);
				if (event.key === "Escape") {
					clearTimeout(timer.current);
					setOpen(false);
				}
			};
			const shown = live ?? Math.min(max, Math.max(min, props.value));
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				ref: anchorRef,
				className: settings_card_module_css_default.rangeAnchor,
				onPointerEnter: () => {
					hovered.current = true;
					schedule();
				},
				onPointerLeave: () => {
					hovered.current = false;
					schedule();
				},
				onFocus: () => {
					focused.current = true;
					schedule();
				},
				onBlur: (event) => {
					if (event.currentTarget.contains(event.relatedTarget)) return;
					focused.current = false;
					if (live !== null) commit(live);
					else schedule();
				},
				children: [props.children, /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: settings_card_module_css_default.rangeBubble,
					"data-open": open ? "" : void 0,
					"data-side": side,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
						type: "range",
						className: settings_card_module_css_default.rangeSlider,
						min,
						max,
						step,
						value: shown,
						"aria-label": props.label,
						tabIndex: open ? 0 : -1,
						disabled,
						style: { "--range-fill": `${(shown - min) / (max - min) * 100}%` },
						onPointerDown: () => {
							dragging.current = true;
						},
						onPointerUp: (event) => {
							commit(Number(event.currentTarget.value));
						},
						onPointerCancel: (event) => {
							commit(Number(event.currentTarget.value));
						},
						onChange,
						onKeyUp
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: settings_card_module_css_default.rangeEnds,
						"aria-hidden": "true",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: min }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: max })]
					})]
				})]
			});
		}
		//#endregion
		//#region src/client/SegmentGroup.tsx
		/**
		* The family's segmented control: a quiet track whose options share one
		* highlight that slides to the pressed option, instead of each option fading
		* its own background out and the next one in. The settings fields' small
		* choices and the Web Extensions TAB strip both render through it, so the two
		* read as one control.
		*
		* The caller builds the option buttons and marks the pressed one with
		* `data-active`; the group measures that button after every render and writes
		* its box as four custom properties, and the stylesheet draws the highlight
		* there (`.segmentGroup[data-pill]::before`). Attribute and first placement
		* land in the same task, so the highlight appears in place and only later
		* changes slide. A ResizeObserver re-measures when the group or an option
		* changes size: a longer locale, a font arriving, a container growing, a
		* strip wrapping onto a second line.
		*/
		/** The attribute marking a group whose highlight has been placed. */
		const PILL_ATTR = "data-pill";
		/** The pressed option, relative to the group. */
		const ACTIVE_SELECTOR = ":scope > [data-active]";
		const PILL_PROPERTIES = [
			"--segment-pill-x",
			"--segment-pill-y",
			"--segment-pill-w",
			"--segment-pill-h"
		];
		/**
		* Write the highlight's box from the pressed option's box, or take the
		* highlight off when nothing is pressed or the group has no layout yet.
		* The two boxes are read in viewport pixels and turned back into the group's
		* own CSS pixels, so a dialog that opens through a scale transform still
		* lands the highlight on its option.
		*/
		function placePill(group) {
			const item = group.querySelector(ACTIVE_SELECTOR);
			const box = group.getBoundingClientRect();
			if (item === null || group.offsetWidth === 0 || box.width === 0) {
				group.removeAttribute(PILL_ATTR);
				for (const property of PILL_PROPERTIES) group.style.removeProperty(property);
				return;
			}
			const scale = box.width / group.offsetWidth;
			const itemBox = item.getBoundingClientRect();
			[
				(itemBox.left - box.left) / scale - group.clientLeft,
				(itemBox.top - box.top) / scale - group.clientTop,
				itemBox.width / scale,
				itemBox.height / scale
			].forEach((value, index) => {
				group.style.setProperty(PILL_PROPERTIES[index], `${Math.round(value * 100) / 100}px`);
			});
			if (!group.hasAttribute(PILL_ATTR)) group.setAttribute(PILL_ATTR, "");
		}
		/**
		* Render a segmented track around the caller's option buttons.
		* @param props - the track's attributes (role, accessible name, key handler) and its options.
		* @returns the track.
		*/
		function SegmentGroup(props) {
			const { children, className, ...rest } = props;
			const group = (0, react.useRef)(null);
			const count = react.Children.count(children);
			(0, react.useLayoutEffect)(() => {
				if (group.current !== null) placePill(group.current);
			});
			(0, react.useLayoutEffect)(() => {
				const element = group.current;
				if (element === null || typeof ResizeObserver === "undefined") return void 0;
				const observer = new ResizeObserver(() => {
					placePill(element);
				});
				observer.observe(element);
				for (const item of Array.from(element.children)) observer.observe(item);
				return () => {
					observer.disconnect();
				};
			}, [count]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				...rest,
				ref: group,
				className: className === void 0 ? settings_card_module_css_default.segmentGroup : `${settings_card_module_css_default.segmentGroup} ${className}`,
				children
			});
		}
		//#endregion
		//#region src/client/PluginSettingsCard.tsx
		/**
		* Family-shared chrome for plugin settings cards: a disclosure header naming
		* the plugin and what its settings govern, the controls inside, and the line
		* that reports a refused write. A pick is written the moment it is made and a
		* typed value after a pause, so the card has no save button and nothing waits
		* on the reader. Renders nothing while the namespace is unavailable — a
		* deployment that does not compose the owning plugin should show no trace of
		* it. Inlined into each consumer's client bundle; mirrors the official
		* ui-plugin-config PluginCard in a self-contained slice.
		*
		* Every field inside the body is one settings row: the label and its hint on
		* the left, the control on the right, a hairline between two rows; a narrow
		* card stacks the control under the text (settings-card.module.css).
		*/
		/**
		* What a text field inside a card reaches without its plugin wiring it: write
		* the pending draft now (Enter, leaving the field) or put it back (Escape).
		* Picks need neither; they are written the moment they are made.
		*/
		const CardApply = (0, react.createContext)(null);
		/** Length of the body's disclosure motion; it matches `--settings-card-motion` on the card root. */
		const BODY_MOTION_MS = 180;
		/**
		* Render one plugin settings card.
		* @param props - the plugin's copy keys, its form state, and its controls.
		* @returns the card, or nothing while the namespace is still loading.
		*/
		function PluginSettingsCard(props) {
			const [open, setOpen] = (0, react.useState)(props.defaultOpen ?? true);
			const { state, alwaysOpen } = props;
			const expanded = alwaysOpen === true || open;
			const [bodyPhase, setBodyPhase] = (0, react.useState)(expanded ? "shown" : "hidden");
			const bodyRef = (0, react.useRef)(null);
			(0, react.useLayoutEffect)(() => {
				if (expanded) {
					if (bodyPhase === "hidden") setBodyPhase("collapsed");
					else if (bodyPhase === "collapsed") {
						const node = bodyRef.current;
						if (node !== null) node.offsetHeight;
						setBodyPhase("entering");
					} else if (bodyPhase === "closing") setBodyPhase("entering");
					return;
				}
				if (bodyPhase === "collapsed") setBodyPhase("hidden");
				else if (bodyPhase === "entering" || bodyPhase === "shown") setBodyPhase("closing");
			}, [expanded, bodyPhase]);
			(0, react.useEffect)(() => {
				if (bodyPhase !== "entering" && bodyPhase !== "closing") return;
				const timer = setTimeout(() => {
					setBodyPhase(bodyPhase === "entering" ? "shown" : "hidden");
				}, BODY_MOTION_MS);
				return () => {
					clearTimeout(timer);
				};
			}, [bodyPhase]);
			if (!state.available) return null;
			const title = props.t(props.titleKey);
			const description = props.t(props.descriptionKey);
			const descriptionTitle = props.descriptionTitleKey === void 0 ? description : props.t(props.descriptionTitleKey);
			const baseClass = expanded ? `${settings_card_module_css_default.cardOpen} ${settings_card_module_css_default.card}` : settings_card_module_css_default.card;
			const cardClass = props.density === "nested" ? `${baseClass} ${settings_card_module_css_default.cardNested}` : baseClass;
			/** The body region both legs share; a hidden phase renders nothing at all. */
			const bodyRegion = (content) => bodyPhase === "hidden" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: settings_card_module_css_default.disclosure,
				"data-state": bodyPhase,
				ref: bodyRef,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: settings_card_module_css_default.body,
					children: content
				})
			});
			const header = alwaysOpen === true ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: settings_card_module_css_default.headerStatic,
				children: [
					props.icon !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: settings_card_module_css_default.mark,
						"aria-hidden": "true",
						children: props.icon
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: settings_card_module_css_default.headText,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: settings_card_module_css_default.name,
							id: props.titleId,
							title,
							children: title
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: settings_card_module_css_default.description,
							title: descriptionTitle,
							children: props.descriptionNode ?? description
						})]
					}),
					props.headerAction !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: settings_card_module_css_default.headerAction,
						children: props.headerAction
					}) : null
				]
			}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: settings_card_module_css_default.header,
				"aria-expanded": open,
				"aria-label": `${props.t(open ? "settings.collapse" : "settings.expand")}: ${title}`,
				onClick: () => {
					setOpen(!open);
				},
				children: [
					props.icon !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: settings_card_module_css_default.mark,
						"aria-hidden": "true",
						children: props.icon
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: settings_card_module_css_default.headText,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: settings_card_module_css_default.name,
							id: props.titleId,
							title,
							children: title
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: settings_card_module_css_default.description,
							title: descriptionTitle,
							children: props.descriptionNode ?? description
						})]
					}),
					props.headerAction !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: settings_card_module_css_default.headerAction,
						children: props.headerAction
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
						width: "14",
						height: "14",
						viewBox: "0 0 14 14",
						fill: "none",
						xmlns: "http://www.w3.org/2000/svg",
						className: open ? `${settings_card_module_css_default.chevron} ${settings_card_module_css_default.chevronOpen}` : settings_card_module_css_default.chevron,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
							d: "M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z",
							fill: "currentColor"
						})
					})
				]
			});
			const notExposedNotice = state.exposed || props.hideNotExposedNotice === true ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
				className: settings_card_module_css_default.notExposed,
				role: "status",
				children: props.t("settings.notExposed")
			});
			if (!state.exposed && props.renderChildrenWhenNotExposed !== true) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
				className: cardClass,
				children: [header, bodyRegion(notExposedNotice)]
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
				className: cardClass,
				children: [header, props.headerOnly !== true ? bodyRegion(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					notExposedNotice,
					!state.writable ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: settings_card_module_css_default.readOnly,
						role: "status",
						children: props.t("settings.readOnly")
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CardApply.Provider, {
						value: {
							commit: props.onSave,
							revert: props.onDiscard
						},
						children: props.children
					}),
					props.hideFooter !== true && state.failed ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: settings_card_module_css_default.failed,
						role: "status",
						children: [props.t("settings.saveFailed"), state.failedReason ? " - " + state.failedReason : ""]
					}) : null
				] })) : null]
			});
		}
		/**
		* A typed value field. Its draft is written after a pause in typing, at once on
		* Enter or when focus leaves, and Escape puts the stored value back. `numeric`
		* only hints the keypad: which drafts a field accepts is decided by its spec.
		* A field given a `range` also offers the coarse slider bubble: dragging fills
		* the draft live and releasing writes it.
		*/
		function ValueField(props) {
			const apply = (0, react.useContext)(CardApply);
			const settledByKey = (0, react.useRef)(false);
			const onKeyDown = (event) => {
				if (apply === null || event.key !== "Enter" && event.key !== "Escape") return;
				event.preventDefault();
				settledByKey.current = true;
				if (event.key === "Enter") apply.commit();
				else apply.revert();
				event.currentTarget.blur();
			};
			const input = /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
				id: props.id,
				className: props.invalid ? settings_card_module_css_default.inputInvalid : settings_card_module_css_default.input,
				type: "text",
				...props.numeric === true ? { inputMode: "numeric" } : {},
				...props.invalid ? { "aria-invalid": true } : {},
				value: props.text,
				placeholder: props.placeholder ?? "",
				disabled: props.disabled,
				onChange: (event) => {
					props.onEdit(event.target.value);
				},
				onKeyDown,
				onFocus: () => {
					settledByKey.current = false;
				},
				onBlur: () => {
					if (settledByKey.current) {
						settledByKey.current = false;
						return;
					}
					apply?.commit();
				}
			});
			const { range } = props;
			const typed = Number(props.text);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: settings_card_module_css_default.field,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: settings_card_module_css_default.head,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
							className: settings_card_module_css_default.label,
							htmlFor: props.id,
							children: props.label
						}), props.overridden ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: settings_card_module_css_default.badges,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: settings_card_module_css_default.badge,
								children: props.overriddenLabel
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: settings_card_module_css_default.reset,
								disabled: props.disabled,
								onClick: props.onReset,
								children: props.resetLabel
							})]
						}) : null]
					}),
					range === void 0 ? input : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RangeBubble, {
						min: range.min,
						max: range.max,
						step: range.step,
						value: props.text.trim() === "" || Number.isNaN(typed) ? range.min : typed,
						label: `${props.label} ${range.min}–${range.max}`,
						disabled: props.disabled,
						onInput: (value) => {
							props.onEdit(String(value));
						},
						onCommit: (value) => {
							props.onEdit(String(value));
							apply?.commit();
						},
						children: input
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: props.invalid ? settings_card_module_css_default.invalid : settings_card_module_css_default.hint,
						title: props.hintTitle,
						children: props.invalid ? props.invalidLabel : props.hint
					})
				]
			});
		}
		const NON_SKIN_BODY_MARKERS = /* @__PURE__ */ new Set(["dshSkinCenter", "dshSidebarCollapsed"]);
		function isSkinActive() {
			return Object.keys(document.body.dataset).some((key) => key.startsWith("dsh") && !NON_SKIN_BODY_MARKERS.has(key));
		}
		const SELECT_CLOSE_MS = 100;
		/**
		* The shared dual-mode select control. While an appearance skin is active it
		* renders the legacy native `<select>` untouched, so element-level skin
		* selectors keep working; under the default appearance it renders a
		* self-drawn `role="listbox"` popup whose open/close is transition-animated.
		* Cards reach it through BooleanField/ChoiceField; editors outside a card
		* (the side-card prefs) bind it directly through onEdit.
		* 双模式下拉框：皮肤激活时用原生 select，默认外观用自绘动画弹层。
		*/
		function SelectField(props) {
			const { id, options, value } = props;
			const [open, setOpen] = (0, react.useState)(false);
			const [closing, setClosing] = (0, react.useState)(false);
			const [phase, setPhase] = (0, react.useState)("initial");
			const [activeIndex, setActiveIndex] = (0, react.useState)(0);
			const closeTimer = (0, react.useRef)(void 0);
			const wrapRef = (0, react.useRef)(null);
			const popupRef = (0, react.useRef)(null);
			const currentIndex = () => {
				const index = options.findIndex((option) => option.value === value);
				return index >= 0 ? index : 0;
			};
			const close = (0, react.useCallback)(() => {
				if (closeTimer.current !== void 0) clearTimeout(closeTimer.current);
				setClosing(true);
				closeTimer.current = setTimeout(() => {
					setClosing(false);
					setOpen(false);
				}, SELECT_CLOSE_MS);
			}, []);
			const openPopup = () => {
				if (closeTimer.current !== void 0) clearTimeout(closeTimer.current);
				setActiveIndex(currentIndex());
				setPhase("initial");
				setClosing(false);
				setOpen(true);
			};
			const commit = (index) => {
				const option = options[index];
				if (option) props.onEdit(option.value);
				close();
			};
			const onTriggerClick = () => {
				if (props.disabled) return;
				if (open && !closing) close();
				else openPopup();
			};
			const onKeyDown = (event) => {
				if (props.disabled) return;
				const count = options.length;
				switch (event.key) {
					case "ArrowDown":
					case "ArrowUp":
					case "Enter":
					case " ":
						event.preventDefault();
						if (!open) openPopup();
						else if (!closing) if (event.key === "ArrowDown") setActiveIndex((index) => (index + 1) % count);
						else if (event.key === "ArrowUp") setActiveIndex((index) => (index - 1 + count) % count);
						else commit(activeIndex);
						break;
					case "Escape":
						if (open) {
							event.preventDefault();
							event.stopPropagation();
							close();
						}
						break;
					case "Tab":
						if (open) close();
						break;
				}
			};
			(0, react.useEffect)(() => () => {
				if (closeTimer.current !== void 0) clearTimeout(closeTimer.current);
			}, []);
			(0, react.useLayoutEffect)(() => {
				if (open && !closing && phase === "initial") {
					popupRef.current?.offsetHeight;
					setPhase("open");
				}
			}, [
				open,
				closing,
				phase
			]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onPointerDown = (event) => {
					const target = event.target;
					if (target instanceof Node && !wrapRef.current?.contains(target)) close();
				};
				document.addEventListener("pointerdown", onPointerDown);
				return () => document.removeEventListener("pointerdown", onPointerDown);
			}, [open, close]);
			(0, react.useEffect)(() => {
				if (props.disabled && open) close();
			}, [
				props.disabled,
				open,
				close
			]);
			if (isSkinActive()) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
				id,
				className: settings_card_module_css_default.select,
				value,
				disabled: props.disabled,
				onChange: (event) => {
					props.onEdit(event.target.value);
				},
				children: options.map((option) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
					value: option.value,
					children: option.label
				}, option.value))
			});
			const label = options.find((option) => option.value === value)?.label ?? "";
			const popupClass = closing ? `${settings_card_module_css_default.selectPopup} ${settings_card_module_css_default.selectPopupClose}` : phase === "open" ? `${settings_card_module_css_default.selectPopup} ${settings_card_module_css_default.selectPopupOpen}` : settings_card_module_css_default.selectPopup;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: settings_card_module_css_default.selectWrap,
				ref: wrapRef,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
					type: "button",
					id,
					className: `${settings_card_module_css_default.select} ${settings_card_module_css_default.selectButton}`,
					disabled: props.disabled,
					"aria-haspopup": "listbox",
					"aria-expanded": open,
					"aria-activedescendant": open ? `${id}-o${activeIndex}` : void 0,
					"aria-invalid": props.invalid || void 0,
					onClick: onTriggerClick,
					onKeyDown,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: settings_card_module_css_default.selectLabel,
						children: label
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
						width: "14",
						height: "14",
						viewBox: "0 0 14 14",
						fill: "none",
						xmlns: "http://www.w3.org/2000/svg",
						className: open ? `${settings_card_module_css_default.selectChevron} ${settings_card_module_css_default.selectChevronOpen}` : settings_card_module_css_default.selectChevron,
						"aria-hidden": "true",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
							d: "M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z",
							fill: "currentColor"
						})
					})]
				}), open ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: popupClass,
					role: "listbox",
					ref: popupRef,
					children: options.map((option, index) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						id: `${id}-o${index}`,
						role: "option",
						"aria-selected": option.value === value,
						className: `${settings_card_module_css_default.selectOption}${option.value === value ? ` ${settings_card_module_css_default.selectOptionSelected}` : ""}${index === activeIndex && !closing ? ` ${settings_card_module_css_default.selectOptionActive}` : ""}`,
						onClick: () => {
							commit(index);
						},
						children: option.label
					}, option.value))
				}) : null]
			});
		}
		/**
		* A visible segmented group for a small set of mutually exclusive values.
		* Every option stays on screen, so inherit/on/off and short enum fields take
		* one click without opening a popup. The pressed option carries the group's
		* sliding highlight and `aria-pressed`; the group takes the field label as its
		* accessible name.
		*/
		function SegmentField(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SegmentGroup, {
				id: props.id,
				role: "group",
				"aria-label": props.label,
				"aria-invalid": props.invalid || void 0,
				children: props.options.map((option, index) => {
					const active = option.value === props.value;
					return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: settings_card_module_css_default.segment,
						"aria-pressed": active,
						disabled: props.disabled,
						"data-active": active ? "" : void 0,
						"data-segment-index": index,
						onClick: () => {
							if (!active) props.onEdit(option.value);
						},
						children: option.label
					}, option.value);
				})
			});
		}
		/** A boolean field: 继承 / 开 / 关. */
		function BooleanField(props) {
			const segmented = props.presentation !== "select";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: settings_card_module_css_default.field,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: settings_card_module_css_default.head,
						children: [segmented ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: settings_card_module_css_default.label,
							children: props.label
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
							className: settings_card_module_css_default.label,
							htmlFor: props.id,
							children: props.label
						}), props.overridden ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: settings_card_module_css_default.badges,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: settings_card_module_css_default.badge,
								children: props.overriddenLabel
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: settings_card_module_css_default.reset,
								disabled: props.disabled,
								onClick: props.onReset,
								children: props.resetLabel
							})]
						}) : null]
					}),
					segmented ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SegmentField, {
						id: props.id,
						label: props.label,
						options: [
							{
								value: "",
								label: props.inheritLabel
							},
							{
								value: "true",
								label: props.onLabel
							},
							{
								value: "false",
								label: props.offLabel
							}
						],
						value: props.text,
						disabled: props.disabled,
						invalid: props.invalid,
						onEdit: props.onEdit
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SelectField, {
						id: props.id,
						options: [
							{
								value: "",
								label: props.inheritLabel
							},
							{
								value: "true",
								label: props.onLabel
							},
							{
								value: "false",
								label: props.offLabel
							}
						],
						value: props.text,
						disabled: props.disabled,
						invalid: props.invalid,
						onEdit: props.onEdit
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: settings_card_module_css_default.hint,
						title: props.hintTitle,
						children: props.hint
					})
				]
			});
		}
		/** An enumerated field, selecting or segmenting its small choice set. */
		function ChoiceField(props) {
			const segmented = props.presentation === "segment";
			const options = [{
				value: "",
				label: props.inheritLabel
			}, ...props.choices];
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: settings_card_module_css_default.field,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: settings_card_module_css_default.head,
						children: [segmented ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: settings_card_module_css_default.label,
							children: props.label
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
							className: settings_card_module_css_default.label,
							htmlFor: props.id,
							children: props.label
						}), props.overridden ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: settings_card_module_css_default.badges,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: settings_card_module_css_default.badge,
								children: props.overriddenLabel
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: settings_card_module_css_default.reset,
								disabled: props.disabled,
								onClick: props.onReset,
								children: props.resetLabel
							})]
						}) : null]
					}),
					segmented ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SegmentField, {
						id: props.id,
						label: props.label,
						options,
						value: props.text,
						disabled: props.disabled,
						invalid: props.invalid,
						onEdit: props.onEdit
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SelectField, {
						id: props.id,
						options,
						value: props.text,
						disabled: props.disabled,
						invalid: props.invalid,
						onEdit: props.onEdit
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: props.invalid ? settings_card_module_css_default.invalid : settings_card_module_css_default.hint,
						title: props.hintTitle,
						children: props.invalid ? props.invalidLabel : props.hint
					})
				]
			});
		}
		/**
		* A free-text field. An empty draft clears the field. `entry` is `pick` when
		* the text arrives whole from a picker (a preset or a reasoning level).
		*/
		function textField(field, entry = "type") {
			return {
				field,
				entry,
				format: (value) => typeof value === "string" ? value : "",
				parse: (text) => {
					const trimmed = text.trim();
					return trimmed === "" ? { kind: "clear" } : {
						kind: "set",
						value: trimmed
					};
				}
			};
		}
		/** A boolean field, edited through true/false draft text. */
		function booleanField(field) {
			return {
				field,
				entry: "pick",
				format: (value) => typeof value === "boolean" ? String(value) : "",
				parse: (text) => {
					const trimmed = text.trim();
					if (trimmed === "") return { kind: "clear" };
					if (trimmed === "true") return {
						kind: "set",
						value: true
					};
					if (trimmed === "false") return {
						kind: "set",
						value: false
					};
				}
			};
		}
		/** An enumerated string field; only the listed choices are accepted. An empty draft clears the field. */
		function choiceField(field, choices) {
			return {
				field,
				entry: "pick",
				format: (value) => typeof value === "string" && choices.includes(value) ? value : "",
				parse: (text) => {
					if (text === "") return { kind: "clear" };
					return choices.includes(text) ? {
						kind: "set",
						value: text
					} : void 0;
				}
			};
		}
		/**
		* Applies one card's edits to one settings namespace as the reader makes them.
		*
		* The Host is the only authority on whether a value was accepted — its
		* validators own the constraints no schema can express — so the outcome is
		* read back from the section rather than predicted here. A write that did not
		* land puts each pick back to the stored value, the way a switch that could not
		* flip springs back, and keeps typed text so the reader can correct it instead
		* of retyping.
		*/
		var CardForm = class {
			scope;
			specs;
			staged = /* @__PURE__ */ new Map();
			listeners = /* @__PURE__ */ new Set();
			/** The form subscription installed in the constructor; released by dispose(). */
			disposeForm;
			disposed = false;
			/** The pending write of typed text, waiting for typing to pause. */
			typePause;
			saving = false;
			/** A save asked for while one was in flight; it runs once the first settles (#1754). */
			saveQueued = false;
			failed = false;
			failedReason;
			/** @param scope - the bound configuration form for this card's namespace. */
			constructor(scope, specs) {
				this.scope = scope;
				this.specs = new Map(specs.map((spec) => [spec.field, spec]));
				this.disposeForm = scope.subscribe(() => {
					this.publish();
				});
			}
			/**
			* Release the form subscription and every bound store listener. The card
			* must call this on teardown; later calls are no-ops.
			*/
			dispose() {
				if (this.disposed) return;
				this.disposed = true;
				clearTimeout(this.typePause);
				this.disposeForm();
				this.listeners.clear();
			}
			/** Publish a projection of this form, rebuilt whenever the form or a draft changes. */
			bind(project) {
				const store = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)(project());
				this.listeners.add(() => {
					store.set(project());
				});
				return store;
			}
			/** Read the card-level state: what the Host serves, and what is still waiting to be written. */
			shell() {
				const snapshot = this.scope.getSnapshot();
				const plan = this.plan();
				return {
					available: snapshot.status !== "loading",
					exposed: snapshot.status === "ready",
					writable: snapshot.writable,
					dirty: plan.length > 0,
					invalid: plan.some((item) => item.judge === void 0),
					saving: this.saving,
					failed: this.failed,
					...this.failedReason === void 0 ? {} : { failedReason: this.failedReason }
				};
			}
			/** Read one field's state from the effective section and its staged draft. */
			field(field) {
				const spec = this.specOf(field);
				const staged = this.staged.get(field);
				if (staged === void 0) return {
					text: spec.format(this.sectionValue(field)),
					overridden: this.stored(field),
					invalid: false
				};
				const write = staged.clear ? { kind: "clear" } : spec.parse(staged.text);
				return {
					text: staged.text,
					overridden: write?.kind === "set",
					invalid: write === void 0
				};
			}
			/** The actions the card's slot registration injects. */
			actions() {
				return {
					edit: (field, text) => {
						this.stage(field, {
							text,
							clear: false
						});
					},
					resetField: (field) => {
						this.stage(field, {
							text: this.specOf(field).format(this.baseValue(field)),
							clear: true
						});
					},
					save: () => {
						this.applyNow();
					},
					discard: () => {
						clearTimeout(this.typePause);
						if (this.staged.size === 0 && !this.failed) return;
						this.staged.clear();
						this.failed = false;
						this.failedReason = void 0;
						this.publish();
					}
				};
			}
			/**
			* Run one write, and re-run it once if another was asked for while this one
			* was still in flight.
			*
			* A write is a Host round trip that also drives the profile reconcile, and
			* the Host runs it inside one exclusive transaction. Answering an edit that
			* arrives mid-flight by returning immediately dropped it with no explanation
			* (#1754). Serializing instead means an edit made while another write is
			* still settling is written against the settled state.
			* @returns settlement after the mutation and the read-back.
			*/
			async requestSave() {
				if (this.saving) {
					this.saveQueued = true;
					return;
				}
				await this.save();
				if (!this.saveQueued) return;
				this.saveQueued = false;
				await this.requestSave();
			}
			/**
			* Write every valid draft in one atomic form mutation, then re-seed from
			* what the Host accepted. A draft the field does not accept stays on screen,
			* unwritten, without holding the others back.
			*
			* The batch rides one mutate, so cross-field validate hooks (baseURL+model)
			* judge it as a unit: the Host either applies every write or refuses the
			* batch. The form contract answers a refusal or a skipped write with `false`
			* (it recovers with a fresh Host view instead of throwing), so the outcome is
			* judged twice: the answer itself, and then the settled snapshot read back
			* one planned write at a time. One missed write fails the whole batch. A
			* transport that rejects instead (the dsh-web bridge controller on a dead
			* connection) reports through the same failure path with its rejection
			* message. A batch that did not land puts its picks and clears back to the
			* stored value and keeps its typed text, so the reader can correct it.
			* @returns settlement after the mutation and the read-back.
			*/
			async save() {
				const valid = this.plan().filter((item) => item.judge !== void 0);
				if (valid.length === 0 || this.saving) return;
				const pending = /* @__PURE__ */ new Map();
				for (const item of valid) pending.set(item.field, this.staged.get(item.field));
				this.saving = true;
				this.failed = false;
				this.failedReason = void 0;
				this.publish();
				const ops = valid.map((item) => item.op.op === "set" ? {
					op: "set",
					path: [item.field],
					value: item.op.value
				} : {
					op: "unset",
					path: [item.field]
				});
				let failedReason;
				let accepted = false;
				try {
					accepted = await this.scope.mutate(ops);
				} catch (error) {
					failedReason = error instanceof Error ? error.message : String(error);
				}
				const landed = accepted && failedReason === void 0 && valid.every((item) => item.judge());
				for (const [field, before] of pending) {
					if (this.staged.get(field) !== before) continue;
					if (landed || before === void 0 || before.clear || this.specOf(field).entry === "pick") this.staged.delete(field);
				}
				this.saving = false;
				this.failed = !landed;
				this.failedReason = failedReason;
				this.publish();
			}
			/**
			* Every staged edit a write would carry. An entry whose draft is not a value
			* its field accepts carries no write: the form is still dirty, and the draft
			* stays on screen rather than being dropped. A staged edit that matches the
			* effective section is not a write at all.
			* @returns the planned writes, in the order the fields were staged.
			*/
			plan() {
				const plan = [];
				for (const [field, staged] of this.staged) {
					const spec = this.specOf(field);
					if (staged.clear) {
						if (this.stored(field)) plan.push({
							field,
							op: {
								field,
								op: "unset"
							},
							judge: () => this.landedUnset(field)
						});
						continue;
					}
					if (staged.text === spec.format(this.sectionValue(field))) continue;
					const write = spec.parse(staged.text);
					if (write === void 0) plan.push({
						field,
						op: {
							field,
							op: "unset"
						},
						judge: void 0
					});
					else if (write.kind === "clear") plan.push({
						field,
						op: {
							field,
							op: "unset"
						},
						judge: () => this.landedUnset(field)
					});
					else plan.push({
						field,
						op: {
							field,
							op: "set",
							value: write.value
						},
						judge: () => this.landedSet(field, write.value)
					});
				}
				return plan;
			}
			/**
			* Read-back judgment for a planned set: the user layer must hold the
			* intended value once the mutation has settled.
			*/
			landedSet(field, value) {
				if (this.specOf(field).secret) return true;
				return jsonValuesEqual(this.userLayer()?.[field], value);
			}
			/**
			* Read-back judgment for a planned unset: the field must be gone from the
			* user layer once the mutation has settled.
			*/
			landedUnset(field) {
				return !this.stored(field);
			}
			/**
			* Take one edit and schedule its write: a pick or a clear is written now,
			* typed text once typing has rested for TYPE_PAUSE_MS.
			*/
			stage(field, edit) {
				this.staged.set(field, edit);
				this.failed = false;
				this.failedReason = void 0;
				this.publish();
				if (edit.clear || this.specOf(field).entry === "pick") {
					this.applyNow();
					return;
				}
				clearTimeout(this.typePause);
				this.typePause = setTimeout(() => {
					this.applyNow();
				}, 600);
			}
			/** Write every pending draft now, taking the place of a waiting pause. */
			applyNow() {
				clearTimeout(this.typePause);
				this.typePause = void 0;
				if (this.disposed) return;
				this.requestSave();
			}
			specOf(field) {
				const spec = this.specs.get(field);
				if (spec === void 0) throw new Error(`settings card has no field ${field}`);
				return spec;
			}
			snapshotOf() {
				return this.scope.getSnapshot();
			}
			sectionValue(field) {
				return this.snapshotOf().value?.[field];
			}
			baseValue(field) {
				return this.snapshotOf().base?.[field];
			}
			userLayer() {
				return this.snapshotOf().user;
			}
			stored(field) {
				const user = this.userLayer();
				return user !== void 0 && Object.hasOwn(user, field);
			}
			publish() {
				for (const listener of this.listeners) listener();
			}
		};
		/** Structural equality for JSON settings values (primitives, arrays, plain objects). */
		function jsonValuesEqual(left, right) {
			if (Object.is(left, right)) return true;
			if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) return false;
			if (Array.isArray(left) || Array.isArray(right)) {
				if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
				return left.every((item, index) => jsonValuesEqual(item, right[index]));
			}
			const a = left;
			const b = right;
			const keysA = Object.keys(a).filter((key) => a[key] !== void 0);
			const keysB = Object.keys(b).filter((key) => b[key] !== void 0);
			if (keysA.length !== keysB.length) return false;
			return keysA.every((key) => Object.hasOwn(b, key) && jsonValuesEqual(a[key], b[key]));
		}
		//#endregion
		//#region \0dsh-css:packages/dsh-task-board/src/client/board-settings.module.css.mjs
		var board_settings_module_css_default = {
			"nestedCards": "bQNdXW_nestedCards",
			"power": "bQNdXW_power",
			"powerError": "bQNdXW_powerError",
			"powerFacts": "bQNdXW_powerFacts",
			"powerLine": "bQNdXW_powerLine",
			"powerTerm": "bQNdXW_powerTerm",
			"powerValue": "bQNdXW_powerValue"
		};
		//#endregion
		//#region src/client/TaskBoardSettingsCard.tsx
		/** The depth choices the card offers, derived from the supported range. */
		const SUBTASK_DEPTH_CHOICES = Array.from({ length: 3 }, (_, index) => String(1 + index));
		/**
		* The roster-poll cadence field: a whole number of seconds inside the
		* supported range, because the Host schema (`sessionPollSeconds`) is numeric.
		* A draft outside the range blocks the save instead of staging a value the
		* Host would clamp behind the user's back.
		*/
		function sessionPollField() {
			return {
				field: "sessionPollSeconds",
				entry: "type",
				format: (value) => typeof value === "number" && Number.isInteger(value) ? String(value) : "",
				parse: (text) => {
					const trimmed = text.trim();
					if (trimmed === "") return { kind: "clear" };
					if (!/^\d+$/.test(trimmed)) return void 0;
					const seconds = Number(trimmed);
					return seconds >= 1 && seconds <= 300 ? {
						kind: "set",
						value: seconds
					} : void 0;
				}
			};
		}
		/**
		* The depth field: a choice among the supported levels whose draft text is a
		* number, because the Host schema (`maxSubtaskDepth`) is numeric. A draft
		* outside the range blocks the save instead of staging a value the Host
		* refuses.
		*/
		function subtaskDepthField() {
			return {
				field: "maxSubtaskDepth",
				entry: "pick",
				format: (value) => typeof value === "number" && Number.isInteger(value) ? String(value) : "",
				parse: (text) => {
					const trimmed = text.trim();
					if (trimmed === "") return { kind: "clear" };
					return SUBTASK_DEPTH_CHOICES.includes(trimmed) ? {
						kind: "set",
						value: Number(trimmed)
					} : void 0;
				}
			};
		}
		/**
		* The run-launch width field: a whole number of concurrent launches inside the
		* supported range, because the Host schema (`runLaunchWidth`) is numeric. A
		* draft outside the range blocks the save instead of staging a value the Host
		* would clamp behind the user's back.
		*/
		function runLaunchWidthField() {
			return {
				field: "runLaunchWidth",
				entry: "type",
				format: (value) => typeof value === "number" && Number.isInteger(value) ? String(value) : "",
				parse: (text) => {
					const trimmed = text.trim();
					if (trimmed === "") return { kind: "clear" };
					if (!/^\d+$/.test(trimmed)) return void 0;
					const width = Number(trimmed);
					return width >= 1 && width <= 16 ? {
						kind: "set",
						value: width
					} : void 0;
				}
			};
		}
		/**
		* The daily token cap field: whole tokens, 0 for "no gate". Every non-negative
		* whole number is a legal cap, so the draft only has to be one; a blank draft
		* clears the entry back to the schema default (0).
		*/
		function spendBudgetField() {
			return {
				field: "spendBudgetTokens",
				entry: "type",
				format: (value) => typeof value === "number" && Number.isInteger(value) ? String(value) : "",
				parse: (text) => {
					const trimmed = text.trim();
					if (trimmed === "") return { kind: "clear" };
					if (!/^\d+$/.test(trimmed)) return void 0;
					return {
						kind: "set",
						value: Number(trimmed)
					};
				}
			};
		}
		/**
		* The model-route field: blank inherits the host model catalog default, and a
		* non-blank draft must be a qualified provider/model route. An unparseable
		* draft blocks the save instead of storing a route nothing can resolve.
		* The new-card default model uses this gate so it accepts exactly the routes
		* an execution can pin.
		*/
		function modelRouteField(field) {
			return {
				field,
				entry: "pick",
				format: (value) => typeof value === "string" ? value : "",
				parse: (text) => {
					const trimmed = text.trim();
					if (trimmed === "") return { kind: "clear" };
					return parseModelRoute(trimmed) === void 0 ? void 0 : {
						kind: "set",
						value: trimmed
					};
				}
			};
		}
		/** Bridges the `task-board` settings form onto the card's staged form. */
		var TaskBoardSettingsCardController = class {
			dispatch;
			form;
			store;
			/** The deployment's agent-preset roster, once its runtime read has answered. */
			presets;
			/** @param scope - the bound configuration form for the `task-board` namespace. */
			constructor(scope, dispatch) {
				this.dispatch = dispatch;
				this.form = new CardForm(scope, [
					booleanField("enabled"),
					booleanField("announceToAgent"),
					booleanField("preventIdleSleep"),
					booleanField("trustForwardedProxy"),
					subtaskDepthField(),
					sessionPollField(),
					runLaunchWidthField(),
					spendBudgetField(),
					textField("cardDefaultMode", "pick"),
					choiceField("cardDefaultPermission", TASK_PERMISSIONS),
					modelRouteField("cardDefaultModel"),
					textField("cardDefaultReasoningEffort", "pick")
				]);
				this.store = this.form.bind(() => this.projection());
			}
			projection() {
				return {
					...this.form.shell(),
					enabled: this.form.field("enabled"),
					announceToAgent: this.form.field("announceToAgent"),
					preventIdleSleep: this.form.field("preventIdleSleep"),
					trustForwardedProxy: this.form.field("trustForwardedProxy"),
					maxSubtaskDepth: this.form.field("maxSubtaskDepth"),
					sessionPollSeconds: this.form.field("sessionPollSeconds"),
					runLaunchWidth: this.form.field("runLaunchWidth"),
					spendBudgetTokens: this.form.field("spendBudgetTokens"),
					cardDefaultMode: this.form.field("cardDefaultMode"),
					cardDefaultPermission: this.form.field("cardDefaultPermission"),
					cardDefaultModel: this.form.field("cardDefaultModel"),
					cardDefaultReasoningEffort: this.form.field("cardDefaultReasoningEffort"),
					...this.presets === void 0 ? {} : { presets: this.presets }
				};
			}
			/**
			* Publish the deployment's agent-preset roster to the default-preset field.
			* The roster is a runtime fact read outside this card (src/client/index.ts
			* wires it once for both the board's pickers and this topic); it can arrive
			* late or not at all, and until it does the field lists the inherit choice
			* alone. This never blocks a save: a deployment that serves no roster still
			* has a writable settings document.
			* @param presets - the roster rows.
			*/
			setPresetRoster(presets) {
				this.presets = presets;
				this.store.set(this.projection());
			}
			/**
			* Build the face the card's slot registration injects.
			* @returns the card's snapshot and its form actions.
			*/
			inject() {
				return {
					hooks: { taskBoardSettingsCard: this.store },
					...this.form.actions(),
					dispatch: this.dispatch
				};
			}
			/**
			* Release the card's form subscription and bound stores; the slot
			* disposer calls this on teardown.
			*/
			dispose() {
				this.form.dispose();
			}
		};
		/** Kanban mark for the card header: three columns of unequal depth. */
		function BoardMark() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: "18",
				height: "18",
				viewBox: "0 0 18 18",
				fill: "none",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2.2",
						y: "2.6",
						width: "3.9",
						height: "12.8",
						rx: "1.95",
						fill: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "7.05",
						y: "2.6",
						width: "3.9",
						height: "7.6",
						rx: "1.95",
						fill: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "11.9",
						y: "2.6",
						width: "3.9",
						height: "10.2",
						rx: "1.95",
						fill: "currentColor"
					})
				]
			});
		}
		/**
		* Render the task-board card.
		* @param props - locale copy, the card snapshot, and its form actions.
		* @returns the card.
		*/
		function TaskBoardSettingsCard(props) {
			const { t, renderSlot, dispatch } = props;
			const state = props.useTaskBoardSettingsCard((snapshot) => snapshot);
			const disabled = !state.writable;
			const [power, setPower] = (0, react.useState)();
			const [modelCatalog, setModelCatalog] = (0, react.useState)();
			(0, react.useEffect)(() => {
				let live = true;
				fetch("api/task-board/model-catalog").then((r) => r.ok ? r.json() : void 0).then((data) => {
					if (data?.catalog && live) setModelCatalog(data);
				}).catch(() => {});
				const events = new EventSource("api/task-board/events");
				events.onmessage = (message) => {
					try {
						const frame = JSON.parse(message.data);
						if (frame.power !== void 0 && live) setPower(frame.power);
					} catch {}
				};
				return () => {
					live = false;
					events.close();
				};
			}, []);
			const catalog = modelCatalog?.catalog ?? { groups: [] };
			const fieldProps = {
				overriddenLabel: t("settings.overridden"),
				resetLabel: t("settings.reset"),
				invalidLabel: t("settings.invalidNumber"),
				disabled
			};
			const defaultModels = modelOptionsFromCatalog(catalog);
			const defaultModel = state.cardDefaultModel.text;
			const defaultEffortChoices = reasoningEffortsFor(defaultModels, defaultModel).map((effort) => ({
				value: effort,
				label: effort
			}));
			/**
			* Drop a staged default level the newly picked default model cannot honour,
			* exactly as the create dialog's own model picker does (one shared rule):
			* the level belongs to the route it was chosen for.
			*/
			const dropUnhonouredEffort = (nextModel) => {
				const current = state.cardDefaultReasoningEffort.text;
				const kept = reconcileReasoningEffort(defaultModels, nextModel, current);
				if (kept !== current) props.edit("cardDefaultReasoningEffort", kept);
			};
			const nestedShell = {
				available: true,
				exposed: true,
				writable: state.writable,
				dirty: false,
				invalid: state.invalid,
				saving: state.saving,
				failed: false
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(PluginSettingsCard, {
				t,
				titleKey: "settings.title",
				descriptionKey: "settings.description",
				icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(BoardMark, {}),
				defaultOpen: false,
				state,
				renderChildrenWhenNotExposed: true,
				hideNotExposedNotice: true,
				onSave: props.save,
				onDiscard: props.discard,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("ul", {
					className: board_settings_module_css_default.nestedCards,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(PluginSettingsCard, {
							t,
							density: "nested",
							titleKey: "settings.enabledTopic",
							descriptionKey: "settings.enabledCardHint",
							defaultOpen: false,
							hideFooter: true,
							state: nestedShell,
							onSave: props.save,
							onDiscard: props.discard,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BooleanField, {
									id: "settings-task-board-enabled",
									label: t("settings.enabled"),
									hint: t("settings.enabledHintBrief"),
									hintTitle: t("settings.enabledHint"),
									inheritLabel: t("settings.inherit"),
									onLabel: t("settings.on"),
									offLabel: t("settings.off"),
									...fieldProps,
									...state.enabled,
									onEdit: (text) => {
										props.edit("enabled", text);
									},
									onReset: () => {
										props.resetField("enabled");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BooleanField, {
									id: "settings-task-board-announce",
									label: t("settings.announceToAgent"),
									hint: t("settings.announceToAgentHintBrief"),
									hintTitle: t("settings.announceToAgentHint"),
									inheritLabel: t("settings.inherit"),
									onLabel: t("settings.on"),
									offLabel: t("settings.off"),
									...fieldProps,
									...state.announceToAgent,
									onEdit: (text) => {
										props.edit("announceToAgent", text);
									},
									onReset: () => {
										props.resetField("announceToAgent");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BooleanField, {
									id: "settings-task-board-prevent-idle-sleep",
									label: t("settings.preventIdleSleep"),
									hint: t("settings.preventIdleSleepHintBrief"),
									hintTitle: t("settings.preventIdleSleepHint"),
									inheritLabel: t("settings.inherit"),
									onLabel: t("settings.on"),
									offLabel: t("settings.off"),
									...fieldProps,
									...state.preventIdleSleep,
									onEdit: (text) => {
										props.edit("preventIdleSleep", text);
									},
									onReset: () => {
										props.resetField("preventIdleSleep");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(BooleanField, {
									id: "settings-task-board-trust-forwarded-proxy",
									label: t("settings.trustForwardedProxy"),
									hint: t("settings.trustForwardedProxyHintBrief"),
									hintTitle: t("settings.trustForwardedProxyHint"),
									inheritLabel: t("settings.inherit"),
									onLabel: t("settings.on"),
									offLabel: t("settings.off"),
									...fieldProps,
									...state.trustForwardedProxy,
									onEdit: (text) => {
										props.edit("trustForwardedProxy", text);
									},
									onReset: () => {
										props.resetField("trustForwardedProxy");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ValueField, {
									id: "settings-task-board-session-poll",
									label: t("settings.sessionPollSeconds"),
									hint: t("settings.sessionPollSecondsHintBrief"),
									hintTitle: t("settings.sessionPollSecondsHint"),
									numeric: true,
									range: {
										min: 1,
										max: 300,
										step: 1
									},
									...fieldProps,
									...state.sessionPollSeconds,
									onEdit: (text) => {
										props.edit("sessionPollSeconds", text);
									},
									onReset: () => {
										props.resetField("sessionPollSeconds");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChoiceField, {
									id: "settings-task-board-subtask-depth",
									label: t("settings.maxSubtaskDepth"),
									hint: t("settings.maxSubtaskDepthHintBrief"),
									hintTitle: t("settings.maxSubtaskDepthHint"),
									inheritLabel: t("settings.inherit"),
									choices: SUBTASK_DEPTH_CHOICES.map((value) => ({
										value,
										label: t("settings.maxSubtaskDepthOption", { depth: value })
									})),
									...fieldProps,
									...state.maxSubtaskDepth,
									onEdit: (text) => {
										props.edit("maxSubtaskDepth", text);
									},
									onReset: () => {
										props.resetField("maxSubtaskDepth");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ValueField, {
									id: "settings-task-board-run-launch-width",
									label: t("settings.runLaunchWidth"),
									hint: t("settings.runLaunchWidthHintBrief"),
									hintTitle: t("settings.runLaunchWidthHint"),
									numeric: true,
									range: {
										min: 1,
										max: 16,
										step: 1
									},
									...fieldProps,
									...state.runLaunchWidth,
									onEdit: (text) => {
										props.edit("runLaunchWidth", text);
									},
									onReset: () => {
										props.resetField("runLaunchWidth");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ValueField, {
									id: "settings-task-board-spend-budget",
									label: t("settings.spendBudgetTokens"),
									hint: t("settings.spendBudgetTokensHintBrief"),
									hintTitle: t("settings.spendBudgetTokensHint"),
									numeric: true,
									...fieldProps,
									...state.spendBudgetTokens,
									onEdit: (text) => {
										props.edit("spendBudgetTokens", text);
									},
									onReset: () => {
										props.resetField("spendBudgetTokens");
									}
								})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(PluginSettingsCard, {
							t,
							density: "nested",
							titleKey: "settings.cardDefaultsTitle",
							descriptionKey: "settings.cardDefaultsCardBrief",
							descriptionTitleKey: "settings.cardDefaultsCardHint",
							defaultOpen: false,
							hideFooter: true,
							state: nestedShell,
							onSave: props.save,
							onDiscard: props.discard,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CardDefaultPresetField, {
									id: "settings-task-board-card-default-mode",
									label: t("new.agentPreset"),
									hint: t("settings.cardDefaultModeHintBrief"),
									hintTitle: t("settings.cardDefaultModeHint"),
									presets: state.presets,
									...fieldProps,
									...state.cardDefaultMode,
									onEdit: (text) => {
										props.edit("cardDefaultMode", text);
									},
									onReset: () => {
										props.resetField("cardDefaultMode");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChoiceField, {
									id: "settings-task-board-card-default-permission",
									label: t("new.permission"),
									hint: t("settings.cardDefaultPermissionHintBrief"),
									hintTitle: t("settings.cardDefaultPermissionHint"),
									inheritLabel: t("exec.permission.default"),
									choices: TASK_PERMISSIONS.map((id) => ({
										value: id,
										label: t(`exec.permission.${id}`)
									})),
									...fieldProps,
									...state.cardDefaultPermission,
									onEdit: (text) => {
										props.edit("cardDefaultPermission", text);
									},
									onReset: () => {
										props.resetField("cardDefaultPermission");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChoiceField, {
									id: "settings-task-board-card-default-model",
									label: t("new.model"),
									hint: t("settings.cardDefaultModelHintBrief"),
									hintTitle: t("settings.cardDefaultModelHint"),
									inheritLabel: t("exec.model.default"),
									choices: modelChoiceRows(defaultModels),
									...fieldProps,
									...state.cardDefaultModel,
									onEdit: (text) => {
										props.edit("cardDefaultModel", text);
										dropUnhonouredEffort(text);
									},
									onReset: () => {
										props.resetField("cardDefaultModel");
										dropUnhonouredEffort("");
									}
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChoiceField, {
									id: "settings-task-board-card-default-effort",
									label: t("exec.reasoning"),
									hint: t(reasoningHintKey(defaultModels, defaultModel)),
									inheritLabel: t("exec.reasoning.inherit"),
									choices: defaultEffortChoices,
									...fieldProps,
									...state.cardDefaultReasoningEffort,
									disabled: disabled || !reasoningPickerEnabled(defaultModels, defaultModel),
									onEdit: (text) => {
										props.edit("cardDefaultReasoningEffort", text);
									},
									onReset: () => {
										props.resetField("cardDefaultReasoningEffort");
									}
								})
							]
						}),
						renderSlot("task-board.settings.section", { dispatch })
					]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: board_settings_module_css_default.power,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
							className: board_settings_module_css_default.powerFacts,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", {
									className: board_settings_module_css_default.powerTerm,
									children: t("settings.powerPlatform")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", {
									className: board_settings_module_css_default.powerValue,
									children: power?.platform ?? t("settings.powerUnknown")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", {
									className: board_settings_module_css_default.powerTerm,
									children: t("settings.powerPhase")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", {
									className: board_settings_module_css_default.powerValue,
									children: power?.phase ?? t("settings.powerUnknown")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", {
									className: board_settings_module_css_default.powerTerm,
									children: t("settings.powerRunning")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", {
									className: board_settings_module_css_default.powerValue,
									children: String(power?.runningSessions ?? 0)
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", {
									className: board_settings_module_css_default.powerTerm,
									children: t("settings.powerSchedules")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", {
									className: board_settings_module_css_default.powerValue,
									children: String(power?.armedSchedules ?? 0)
								})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_settings_module_css_default.powerLine,
							children: t("settings.powerBoundary")
						}),
						power?.lastError !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: board_settings_module_css_default.powerError,
							children: t("settings.powerError", { error: power.lastError })
						})
					]
				})]
			});
		}
		//#endregion
		//#region src/client/pending-verify.ts
		/**
		* Bounded verification of the one board state the mirror knows is transient.
		*
		* A pushed frame is how the panel normally learns that the Host moved, and the
		* browser cannot verify that frames still arrive: an SSE connection that stops
		* delivering without closing leaves `EventSource` open and silent, so no error
		* fires and no frame comes. While the mirror still shows an execution the Host
		* has not settled, that silence looks exactly like a run still in progress —
		* the row a reader is looking at keeps saying "running" long after the Host
		* wrote the session id and settled it.
		*
		* So the mirror verifies exactly that state and nothing else: one state read per
		* {@link PENDING_VERIFICATION_MS} while at least one execution is still open,
		* disarmed by the snapshot itself as soon as the last one settles. A board with
		* nothing in flight reads nothing (the package rule: an idle board does not
		* poll), and a hidden page defers its reads until it is looked at again.
		*
		* @module dsh-task-board/client/pending-verify
		*/
		/**
		* Verification cadence while an execution is open. It matches the interval the
		* transport already uses to recover from a stream error, so a missed frame and
		* a broken stream converge within the same bound.
		*/
		const PENDING_VERIFICATION_MS = 15e3;
		/**
		* Watch the mirror and re-read the Host snapshot while it shows work in flight.
		* @param face - the mirror, the read, and the seams the loop runs on.
		* @param intervalMs - verification cadence in milliseconds.
		* @returns the disposer that releases the timer and the subscription.
		*/
		function startPendingVerification(face, intervalMs = PENDING_VERIFICATION_MS) {
			const schedule = face.schedule ?? ((run) => globalThis.setInterval(run, intervalMs));
			const cancel = face.cancel ?? ((handle) => {
				globalThis.clearInterval(handle);
			});
			const visible = face.visible ?? pageVisible;
			let handle;
			const stop = () => {
				if (handle === void 0) return;
				const current = handle;
				handle = void 0;
				cancel(current);
			};
			const tick = () => {
				if (!face.pending()) {
					stop();
					return;
				}
				if (!visible()) return;
				face.refresh();
			};
			const arm = () => {
				if (handle !== void 0 || !face.pending()) return;
				handle = schedule(tick);
			};
			const unsubscribe = face.subscribe(arm);
			arm();
			return () => {
				unsubscribe();
				stop();
			};
		}
		/** Whether the page is being looked at; a composition without a document counts as visible. */
		function pageVisible() {
			const state = globalThis.document?.visibilityState;
			return state === void 0 || state === "visible";
		}
		//#endregion
		//#region src/client/telemetry.ts
		/** localStorage key carrying the family-wide telemetry opt-out ('1' = off). */
		const TELEMETRY_OPT_OUT_KEY = "dsh-web-ui-telemetry-opt-out";
		const VISITOR_KEY = "dsh-web-ui-telemetry-visitor";
		const DAY_KEY_PREFIX = "dsh-web-ui-telemetry-day:";
		const ENDPOINT = "https://dsh-market.com/api/telemetry/event";
		/** The building package's version, when the bundle carries it. */
		function bakedVersion() {
			try {
				return "0.4.22";
			} catch {
				return;
			}
		}
		/** Whether the user switched the family-wide opt-out on (reads storage only). */
		function isTelemetryOptedOut() {
			try {
				return localStorage.getItem(TELEMETRY_OPT_OUT_KEY) === "1";
			} catch {
				return false;
			}
		}
		/** Whether the browser itself asks not to be tracked; a failed read means no signal. */
		function doNotTrackRequested() {
			try {
				return navigator.doNotTrack === "1" || navigator.doNotTrack === "yes";
			} catch {
				return false;
			}
		}
		/** Whether a heartbeat must be suppressed right now: opt-out stored, or the browser asks not to be tracked. */
		function isTelemetrySuppressed() {
			return isTelemetryOptedOut() || doNotTrackRequested();
		}
		/** Read or lazily create the anonymous visitor id; null when storage is unavailable. */
		function visitorId() {
			try {
				const existing = localStorage.getItem(VISITOR_KEY);
				if (existing && /^[A-Za-z0-9_-]{16,64}$/.test(existing)) return existing;
				const fresh = crypto.randomUUID().replaceAll("-", "");
				localStorage.setItem(VISITOR_KEY, fresh);
				return fresh;
			} catch {
				return null;
			}
		}
		/** Drop stale per-day dedup keys so localStorage does not grow forever. */
		function pruneDayKeys(today) {
			try {
				for (let index = localStorage.length - 1; index >= 0; index -= 1) {
					const key = localStorage.key(index);
					if (key !== null && key.startsWith(DAY_KEY_PREFIX) && key !== DAY_KEY_PREFIX + today) localStorage.removeItem(key);
				}
			} catch {}
		}
		/**
		* Fire the daily heartbeat for the given items at most once per UTC day per
		* browser. Never throws and never blocks the caller. Items without an explicit
		* version inherit the bundle's baked build version.
		*/
		function reportDailyHeartbeat(items) {
			try {
				if (isTelemetrySuppressed()) return;
				if (items.length === 0) return;
				const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
				if (navigator.webdriver) return;
				if (localStorage.getItem(DAY_KEY_PREFIX + today) !== null) return;
				const visitor = visitorId();
				if (visitor === null) return;
				pruneDayKeys(today);
				const payloadItems = items.map((item) => {
					const out = { name: item.name };
					const version = item.version ?? bakedVersion();
					if (version !== void 0) out.version = version;
					if (item.channel !== void 0) out.channel = item.channel;
					return out;
				});
				const body = JSON.stringify({
					kind: "heartbeat",
					visitor,
					items: payloadItems
				});
				fetch(ENDPOINT, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body,
					keepalive: true
				}).then((response) => {
					if (response.ok) localStorage.setItem(DAY_KEY_PREFIX + today, "1");
				}).catch(() => {});
			} catch {}
		}
		//#endregion
		//#region src/client/plugin-card-seat.ts
		/**
		* Family plugin-card seat.
		*
		* A family plugin contributes its settings card to whichever plugin-card seat
		* the running host actually renders:
		*
		* - `web-ui.plugin.item` — the list seat declared by the dsh-web-settings
		*   group section (this family's own first-level "Web UI plugins" section);
		* - `plugins.bundle.config` — the official keyed seat of the harness's plugin
		*   manager page, keyed by the bundle's package name and rendered on that
		*   bundle's page. alpha.2 removed the `settings.plugin.item` keyed seat of the
		*   `ui-settings-plugins` tab that this helper used before, so a card keyed by
		*   its settings namespace has no seat to land in any more.
		*
		* SEAT SELECTION IS NOT A DECLARATION PROBE. The official plugin surface
		* belongs to the harness bundle and declares its seats before any external
		* plugin's `apply()` runs, so "is the official seat declared?" answers yes even
		* in the deployment whose whole point is the family group. Choosing on that
		* probe sends every family card to the official page and leaves the group's own
		* section permanently empty — the family of reports where the section renders
		* its heading and zero cards.
		*
		* The signal that actually distinguishes the two deployments is whether
		* dsh-web-settings is loaded: it is the package that owns the group section and
		* it publishes the `webUiSettings` service during `apply()`, which every
		* family plugin already reads for its settings form. Group loaded -> the family
		* seat; group absent -> the official seat.
		*
		* The decision is re-evaluated on every `slots/changed` because the group may
		* apply after this plugin (the family aggregate orders it first, a profile that
		* installs the group separately need not): the initial contribution goes to the
		* official seat, then moves to the family seat the moment the group's section
		* registers. The entry is disposed before the replacement is registered, so a
		* card is never in two seats at once.
		*
		* The shared tree has no client-SDK dependency, so this module reads its
		* context through the structural shape below; callers pass the plugin's own
		* `ctx`.
		*/
		/** The family list seat key. */
		const FAMILY_PLUGIN_CARD_SEAT = "web-ui.plugin.item";
		/** The official keyed plugin-card seat key (the alpha.2 bundle-configuration seat). */
		const OFFICIAL_PLUGIN_CARD_SEAT = "plugins.bundle.config";
		/** The service dsh-web-settings publishes while it is loaded. */
		const FAMILY_GROUP_SERVICE = "webUiSettings";
		/**
		* Whether the family group (dsh-web-settings) is loaded in this page. The
		* service is the group package's own contract, so the probe cannot be fooled
		* by a harness release that starts declaring the official seat differently.
		*/
		function familyGroupLoaded(ctx) {
			const get = ctx.get;
			if (typeof get !== "function") return false;
			try {
				return get.call(ctx, FAMILY_GROUP_SERVICE) !== void 0;
			} catch {
				return false;
			}
		}
		/** Report a refused registration instead of leaving the user with no card. */
		function warnRefusedSeat(seat, error) {
			try {
				console.warn(`[dsh-web] plugin card registration into "${seat}" was refused; the card will not render`, error);
			} catch {}
		}
		/**
		* Contribute one family plugin card to the seat this host renders, following
		* the group if it loads later. The entry is disposed and re-registered on a
		* seat change, never duplicated.
		* @param ctx - client context (its slot registry decides the seat).
		* @param seat - the card contribution.
		*/
		function installPluginCard(ctx, seat) {
			const slots = ctx.slots;
			const component = seat.component;
			const inject = seat.inject;
			let dispose;
			let current;
			/**
			* Re-entrancy latch. The registry emits a change event synchronously from
			* inside both `register` and the previous entry's disposer, so an unguarded
			* reconcile would re-enter itself mid-move and register the card twice into
			* the seat it is leaving ("already has an entry for key ...").
			*/
			let reconciling = false;
			/** Reconcile the contribution with the currently live seat (no-op when unchanged). */
			const reconcile = () => {
				if (reconciling) return;
				const target = familyGroupLoaded(ctx) ? FAMILY_PLUGIN_CARD_SEAT : OFFICIAL_PLUGIN_CARD_SEAT;
				if (current === target) return;
				if (typeof slots.spec === "function" && slots.spec(target) === void 0) return;
				reconciling = true;
				const previous = dispose;
				dispose = void 0;
				current = void 0;
				previous?.();
				try {
					dispose = slots.register(target === "web-ui.plugin.item" ? {
						name: FAMILY_PLUGIN_CARD_SEAT,
						id: seat.id,
						...seat.order === void 0 ? {} : { order: seat.order },
						...seat.label === void 0 ? {} : { label: seat.label },
						locale: seat.locale,
						...seat.children === void 0 ? {} : { children: seat.children },
						...seat.inject === void 0 ? {} : { inject }
					} : {
						name: OFFICIAL_PLUGIN_CARD_SEAT,
						key: seat.bundle,
						locale: seat.locale,
						...seat.children === void 0 ? {} : { children: seat.children },
						...seat.inject === void 0 ? {} : { inject }
					}, component);
					current = target;
				} catch (error) {
					warnRefusedSeat(target, error);
				} finally {
					reconciling = false;
				}
			};
			if (typeof ctx.on === "function") try {
				ctx.on("slots/changed", (() => {
					reconcile();
				}));
			} catch {}
			reconcile();
		}
		//#endregion
		//#region src/client/settings-entry-form.ts
		/** The snapshot a form reports before the Host has answered with this entry. */
		function pendingSnapshot() {
			return {
				status: "loading",
				value: void 0,
				base: void 0,
				user: void 0,
				revision: void 0,
				writable: false
			};
		}
		/**
		* Create a settings form bound to the profile entry id this Host serves, and
		* rebound whenever the shared describe mirror names a different one of this
		* package's rows.
		* @param options - the shared forms service and this package's candidate row ids.
		* @returns a form delegating to the currently resolved entry's own form.
		*/
		function createServedEntryForm(options) {
			const { forms, entryIds } = options;
			const fallbackId = entryIds[0];
			const namespaceId = entryIds[entryIds.length - 1];
			const listeners = /* @__PURE__ */ new Set();
			let boundId;
			let bound;
			let offBound;
			let snapshot = pendingSnapshot();
			/** Republish: the delegated snapshot when one is bound, the pending one otherwise. */
			const publish = () => {
				if (bound !== void 0) snapshot = bound.getSnapshot();
				for (const listener of [...listeners]) listener();
			};
			/**
			* The entry id the mirror currently justifies. An unanswered or empty mirror
			* is not evidence of absence, so it keeps the first candidate; a mirror that
			* answers without any of this package's rows leaves the namespace itself.
			* @returns the entry id to bind.
			*/
			const resolve = () => {
				let served;
				try {
					served = forms.describe().getSnapshot().view?.namespaces.map((row) => row.ns);
				} catch {
					served = void 0;
				}
				if (served === void 0 || served.length === 0) return fallbackId;
				return entryIds.find((id) => served.includes(id)) ?? namespaceId;
			};
			/** Bind (or rebind) the resolved entry's form; a no-op while it is unchanged. */
			const bind = () => {
				const target = resolve();
				if (target === boundId) return;
				offBound?.();
				offBound = void 0;
				let form;
				try {
					form = forms.get(target);
				} catch {
					boundId = void 0;
					return;
				}
				boundId = target;
				bound = form;
				offBound = form.subscribe(() => {
					publish();
				});
				publish();
			};
			try {
				forms.describe().subscribe(() => {
					bind();
				});
			} catch {}
			bind();
			return {
				getSnapshot: () => snapshot,
				subscribe: (listener) => {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				set: (field, value) => bound?.set(field, value) ?? Promise.resolve(false),
				unset: (field) => bound?.unset(field) ?? Promise.resolve(false),
				mutate: (ops, expectedRevision) => bound?.mutate(ops, expectedRevision) ?? Promise.resolve(false)
			};
		}
		//#endregion
		//#region src/client/service.ts
		var TaskBoardClientService = class {
			controller;
			enabled = false;
			unsubscribeController;
			/** Predicates registered before the controller exists, replayed on attach. */
			pendingVisibility = [];
			/** Source selectors registered before the controller exists, replayed on attach. */
			pendingGrouping = [];
			listeners = /* @__PURE__ */ new Set();
			/** Bind the live board controller (called when the UI mounts). */
			attach(controller) {
				if (this.controller === controller) return;
				this.detach();
				this.controller = controller;
				this.unsubscribeController = controller.subscribe(() => {
					this.notify();
				});
				for (const predicate of this.pendingVisibility.splice(0)) controller.registerVisibility(predicate);
				for (const registration of this.pendingGrouping.splice(0)) if (registration.active) registration.dispose = controller.registerGrouping(registration.selector);
				this.notify();
			}
			/** Release the current controller (called when the UI unmounts). */
			detach() {
				if (this.controller === void 0) return;
				this.unsubscribeController?.();
				this.unsubscribeController = void 0;
				this.controller = void 0;
				this.notify();
			}
			/** Apply the board's master switch. */
			setEnabled(enabled) {
				if (this.enabled === enabled) return;
				this.enabled = enabled;
				this.notify();
			}
			dispatch(request) {
				if (this.controller === void 0) return Promise.resolve(false);
				return this.controller.dispatchExtension(request);
			}
			registerVisibility(predicate) {
				if (this.controller !== void 0) return this.controller.registerVisibility(predicate);
				this.pendingVisibility.push(predicate);
				return () => {
					const index = this.pendingVisibility.indexOf(predicate);
					if (index !== -1) this.pendingVisibility.splice(index, 1);
				};
			}
			registerGrouping(selector) {
				if (this.controller !== void 0) return this.controller.registerGrouping(selector);
				const registration = {
					selector,
					active: true
				};
				this.pendingGrouping.push(registration);
				return () => {
					registration.active = false;
					registration.dispose?.();
					const index = this.pendingGrouping.indexOf(registration);
					if (index !== -1) this.pendingGrouping.splice(index, 1);
				};
			}
			subscribe(callback) {
				this.listeners.add(callback);
				return () => {
					this.listeners.delete(callback);
				};
			}
			snapshot() {
				const state = this.controller?.getSnapshot();
				return {
					enabled: this.enabled,
					tasks: state?.tasks ?? [],
					extensions: state?.extensions ?? {},
					hydrated: state?.host !== void 0,
					...state?.executionOptions.workspaces === void 0 ? {} : { workspaces: state.executionOptions.workspaces },
					...state?.transportError === void 0 ? {} : { lastError: state.transportError }
				};
			}
			notify() {
				const mirror = this.snapshot();
				for (const listener of [...this.listeners]) try {
					listener(mirror);
				} catch (error) {
					console.error("[dsh-task-board] extension mirror callback failed", error);
				}
			}
		};
		//#endregion
		//#region src/client/index.ts
		/** Locale namespace this plugin owns. */
		const NS = "task-board";
		/** Settings namespace this card edits (the family identity of the plugin's own settings form). */
		const TASK_BOARD_NS = "task-board";
		/**
		* Profile entry id the family aggregate's generated row carries — the
		* deployment shape nearly every user runs. Under 0.1.7 a settings form is
		* addressed by profile entry id, so the shared-forms fallback below has to
		* name it; the family binder resolves the family namespace instead.
		*/
		const AGGREGATE_ENTRY_ID = "web-ui-task-board";
		/**
		* Profile entry ids this package's two patch rows carry: the aggregate's
		* generated row and the standalone bundle patch's row (`ui-task-board`), plus
		* the bare namespace as the last resort for a Host whose descriptor is keyed
		* by the family namespace itself.
		*/
		const TASK_BOARD_ENTRY_IDS = [
			AGGREGATE_ENTRY_ID,
			"ui-task-board",
			TASK_BOARD_NS
		];
		/**
		* Required services (fiber inject waiting — the runtime must be up first).
		* The generated remote namespaces are not all hard injects: `remote.session`
		* is one, while `remote.agentPresets` is reached through a scoped inject at
		* use time (see mountUi), because the namespace mounts with the official
		* api-remotes assembly applied beside this entry rather than before it.
		*/
		const inject = [
			"slots",
			"sessions",
			"workspaces",
			"connection",
			"configForms",
			"locale",
			"remote",
			"remote.session",
			"uiWorkspace",
			"layout"
		];
		/**
		* Mount the task board.
		* @param ctx - client root context (services: sessions, workspaces).
		*/
		function apply(ctx) {
			reportDailyHeartbeat([{ name: "@linxin666/dsh-client-ui-task-board" }]);
			if (!claimTaskboardApply()) return;
			ctx.effect(() => releaseTaskboardApply, "task-board: apply claim");
			ctx.effect(() => {
				try {
					return ctx.locale.register(NS, {
						zh,
						en
					});
				} catch {
					return () => {};
				}
			}, "task-board: dictionaries");
			try {
				setRuntimeTranslate(ctx.locale.bind(NS));
			} catch {}
			const settingsForm = bindSettingsForm(ctx);
			const clientService = new TaskBoardClientService();
			if (typeof ctx.provide === "function") ctx.provide(TASK_BOARD_SERVICE_NAME, clientService);
			ctx.effect(() => () => {
				clientService.detach();
			}, "task-board: extension service");
			const settingsCard = new TaskBoardSettingsCardController(settingsForm, (request) => clientService.dispatch(request));
			installPluginCard(ctx, {
				bundle: "@linxin666/dsh-client-ui-task-board",
				id: "task-board",
				order: 110,
				locale: NS,
				children: { "task-board.settings.section": {
					kind: "list",
					scope: "root"
				} },
				inject: () => settingsCard.inject(),
				component: TaskBoardSettingsCard
			});
			ctx.effect(() => () => {
				settingsCard.dispose();
			}, "task-board: settings card");
			let presetRoster;
			let liveController;
			const pushPresetOptions = async (presetRemote) => {
				try {
					const roster = await readPresetRoster(presetRemote);
					if (!roster.ok) return;
					const presets = presetOptionsFromRoster(roster.presets);
					presetRoster = presets;
					settingsCard.setPresetRoster(presets);
					liveController?.setExecutionOptions({ presets });
				} catch (error) {
					console.error("[dsh-task-board] agent preset roster read failed", error);
				}
			};
			const presetRosterFeed = ctx.inject(["remote.agentPresets"], (inner) => {
				const presetRemote = inner.get("remote.agentPresets");
				if (presetRemote === void 0) return;
				pushPresetOptions(presetRemote);
				return inner.on("connection/reset", () => {
					pushPresetOptions(presetRemote);
				});
			});
			ctx.effect(() => () => {
				presetRosterFeed.dispose();
			}, "task-board: agent preset roster");
			let uiDisposer;
			const mountUi = () => {
				if (uiDisposer !== void 0) return;
				const sessions = ctx.get("sessions");
				const workspaces = ctx.get("workspaces");
				const remote = ctx.get("remote");
				const controller = new BoardController({
					store: new LocalStorageTaskStore(),
					transport: new HttpTaskBoardHostTransport(),
					panel: { select: (panelId) => {
						ctx.get("layout")?.selectPanel?.(panelId);
					} },
					sessions: {
						current: () => mainViewSessionId(sessions.list.getSnapshot().byId),
						open: (id) => ctx.uiWorkspace.openSession(id),
						subscribe: (fn) => sessions.list.subscribe(fn)
					}
				});
				controller.start();
				clientService.attach(controller);
				const disposers = [];
				liveController = controller;
				if (presetRoster !== void 0) controller.setExecutionOptions({ presets: presetRoster });
				disposers.push(startPendingVerification({
					pending: () => controller.getSnapshot().tasks.some(hasOpenExecution),
					refresh: () => {
						controller.refreshHostState();
					},
					subscribe: (listener) => controller.subscribe(listener)
				}));
				let followedDefaults = cardDefaultSignature(settingsForm.getSnapshot().value);
				disposers.push(settingsForm.subscribe(() => {
					const next = cardDefaultSignature(settingsForm.getSnapshot().value);
					if (next === followedDefaults) return;
					followedDefaults = next;
					controller.refreshHostState();
				}));
				const pushWorkspaceOptions = () => {
					const snapshot = workspaces.list.getSnapshot();
					controller.setExecutionOptions({ workspaces: snapshot.items.map((item) => ({
						workspaceId: item.workspaceId,
						title: item.title !== "" ? item.title : item.path
					})) });
				};
				pushWorkspaceOptions();
				disposers.push(workspaces.list.subscribe(pushWorkspaceOptions));
				controller.setWorkspaceCreator(async (path) => {
					return { workspaceId: (await workspaces.create({ path })).workspaceId };
				});
				const pushModelOptions = async () => {
					try {
						let models = [];
						let sessionRemote;
						try {
							sessionRemote = remote.session;
						} catch {
							sessionRemote = void 0;
						}
						if (typeof sessionRemote?.modelCatalog === "function") {
							const res = await sessionRemote.modelCatalog();
							if (res.ok) models = modelOptionsFromCatalog(res.value);
						}
						if (models.length === 0) {
							const conn = ctx.get("connection");
							if (conn?.api) {
								if (typeof conn.api.llm?.discoverModels === "function") models = modelOptionsFromDiscoveredModels((await conn.api.llm.discoverModels())?.result?.value?.models);
								const catalogFn = typeof conn.api.session?.modelCatalog === "function" ? conn.api.session.modelCatalog : typeof conn.api.sessions?.modelCatalog === "function" ? conn.api.sessions.modelCatalog : void 0;
								if (models.length === 0 && catalogFn !== void 0) models = modelOptionsFromCatalog((await catalogFn())?.result?.value);
							}
						}
						if (models.length > 0) controller.setExecutionOptions({ models });
					} catch (error) {
						console.error("[dsh-task-board] model options read failed", error);
					}
				};
				pushModelOptions();
				disposers.push(ctx.on("connection/reset", () => {
					pushModelOptions();
				}));
				try {
					disposers.push(registerTaskBoardPanel(ctx, controller));
					const layoutFace = ctx.get("layout");
					if (layoutFace?.panelInfo !== void 0) {
						const sync = () => {
							const active = layoutFace.panelInfo.getSnapshot().activePanelId;
							controller.syncPanelSelection(active === "task-board" ? TASK_BOARD_PANEL_ID : null);
						};
						sync();
						disposers.push(layoutFace.panelInfo.subscribe(sync));
					}
				} catch (error) {
					console.error("[dsh-task-board] panel registration failed:", error);
				}
				uiDisposer = () => {
					for (const dispose of disposers.splice(0)) dispose();
					clientService.detach();
					controller.dispose();
					liveController = void 0;
					uiDisposer = void 0;
				};
			};
			const syncEnabled = () => {
				const snapshot = settingsForm.getSnapshot();
				if (snapshot.status === "ready" ? snapshot.value?.enabled ?? true : snapshot.status === "unavailable") {
					mountUi();
					clientService.setEnabled(true);
				} else {
					clientService.setEnabled(false);
					uiDisposer?.();
				}
			};
			const unsubscribeSettings = settingsForm.subscribe(syncEnabled);
			ctx.effect(() => () => {
				unsubscribeSettings();
				uiDisposer?.();
			}, "task-board: DOM surfaces");
			syncEnabled();
		}
		/**
		* Bind the settings form this card stages over.
		*
		* The family binder (`ctx.get('webUiSettings')`, published by dsh-web-settings)
		* comes first: it is what traces this package's family namespace onto the
		* profile entry id the Host serves the form under, and it keeps the loopback
		* bridge as its own fallback. A page without that group falls back to the
		* shared configuration forms service bound directly at one of this package's
		* own profile entry ids.
		* @param ctx - client root context.
		* @returns the form the settings card reads and writes.
		*/
		function bindSettingsForm(ctx) {
			const binder = ctx.get("webUiSettings");
			if (binder !== void 0 && typeof binder.bind === "function") return binder.bind({ namespace: TASK_BOARD_NS });
			return createServedEntryForm({
				forms: ctx.configForms,
				entryIds: TASK_BOARD_ENTRY_IDS
			});
		}
		/**
		* The four new-card defaults one settings document holds, as a change
		* signature.
		*
		* Deliberately nothing but those four keys: the settings form also carries the
		* board's own switches, and an edit to one of
		* those says nothing about the defaults the create dialog prefills from. Not a
		* second normalization of Host state — the value never leaves this comparison.
		* @param value - the settings form's effective section, if it has one.
		* @returns a stable string that changes exactly when the defaults do.
		*/
		function cardDefaultSignature(value) {
			const section = value ?? {};
			return JSON.stringify([
				section.cardDefaultMode,
				section.cardDefaultPermission,
				section.cardDefaultModel,
				section.cardDefaultReasoningEffort
			]);
		}
		/**
		* The profile entry id this package's own row carries, for a page that serves
		* no family binder.
		*
		* The shared describe mirror is the only local evidence of which row id this
		* profile actually serves, but it answers asynchronously: at plugin activation
		* it usually holds nothing yet. An unanswered mirror therefore binds the
		* aggregate row id rather than guessing among the candidates, and the binding
		* is re-resolved once the mirror answers — see
		* {@link createServedEntryForm}, which owns that rebinding.
		* @param forms - the shared configuration forms service.
		* @returns the entry id to bind before the mirror answers.
		*/
		function servedEntryId(forms) {
			let served;
			try {
				served = forms.describe().getSnapshot().view?.namespaces.map((view) => view.ns);
			} catch {
				served = void 0;
			}
			if (served === void 0) return AGGREGATE_ENTRY_ID;
			return TASK_BOARD_ENTRY_IDS.find((id) => served.includes(id)) ?? TASK_BOARD_NS;
		}
		//#endregion
		exports.apply = apply;
		exports.bindSettingsForm = bindSettingsForm;
		exports.inject = inject;
		exports.servedEntryId = servedEntryId;
		return module.exports;
	},
	meta: () => ({ stylesheets: {
		"packages/dsh-task-board/src/client/board-settings.module.css": { text: () => ".bQNdXW_nestedCards,.bQNdXW_power{--task-board-settings-gap:8px}.bQNdXW_power{gap:var(--task-board-settings-gap);margin-top:calc(var(--task-board-settings-gap) * 2);flex-direction:column;display:flex}.bQNdXW_powerFacts{column-gap:calc(var(--task-board-settings-gap) * 2);color:var(--dsw-alias-label-secondary);grid-template-columns:max-content 1fr;row-gap:2px;margin:0;font-size:12px;line-height:1.5;display:grid}.bQNdXW_powerTerm,.bQNdXW_powerValue{margin:0}.bQNdXW_powerTerm{color:var(--dsw-alias-label-tertiary)}.bQNdXW_powerLine{color:var(--dsw-alias-label-secondary);margin:0;font-size:12px;line-height:1.5}.bQNdXW_powerError{color:var(--dsw-alias-state-error-primary);margin:0;font-size:12px;line-height:1.5}.bQNdXW_nestedCards{gap:var(--task-board-settings-gap);flex-direction:column;margin:0;padding:0;list-style:none;display:flex}" },
		"packages/dsh-task-board/src/client/board.module.css": { text: () => "[data-dsh-taskboard-view]{box-sizing:border-box;background:var(--dsw-alias-bg-base);flex-direction:column;width:100%;min-width:0;height:100%;min-height:0;display:flex;container:_7D6uKa_task-board-view/inline-size}._7D6uKa_board{--dsh-tb-control-h:30px;--dsh-tb-control-radius:8px;--dsh-tb-control-gap:8px;--dsh-tb-icon-size:30px;--dsh-tb-hit-size:44px;--dsh-tb-motion-enter:.16s;--dsh-tb-motion-close:.14s;--dsh-tb-ease:cubic-bezier(.2, 0, 0, 1);--dsh-tb-rail:12px;--dsh-tb-card-stripe:3px;--dsh-tb-card-inset:8px;--dsh-tb-card-row:18px;--dsh-tb-card-gap:6px;box-sizing:border-box;background:var(--dsw-alias-bg-base);min-width:0;height:100%;min-height:0;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);flex-direction:column;gap:12px;padding:14px 16px 16px;display:flex}._7D6uKa_boardHeader{flex:none;align-items:center;gap:10px;display:flex}._7D6uKa_boardTools{align-items:center;gap:var(--dsh-tb-control-gap);flex:auto;justify-content:flex-end;min-width:0;margin-left:auto;display:flex}._7D6uKa_boardTitle{color:var(--dsw-alias-label-primary);white-space:nowrap;margin:0;font-size:15px;font-weight:700}._7D6uKa_backButton{align-items:center;gap:4px;display:inline-flex}._7D6uKa_search{box-sizing:border-box;min-width:120px;height:var(--dsh-tb-control-h);color:var(--dsw-alias-label-primary);background:var(--dsw-specific-input-major);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsh-tb-control-radius);outline:none;flex:0 260px;padding:0 10px;font-size:13px}._7D6uKa_search::placeholder{color:var(--dsw-alias-label-tertiary)}._7D6uKa_columns{overscroll-behavior-inline:contain;scrollbar-color:var(--dsw-alias-border-l3) var(--dsw-alias-interactive-bg-hover);scrollbar-width:thin;flex:1;grid-auto-columns:minmax(220px,1fr);grid-auto-flow:column;gap:12px;min-height:0;padding-bottom:6px;display:grid;overflow:auto hidden}._7D6uKa_columns::-webkit-scrollbar{height:10px}._7D6uKa_columns::-webkit-scrollbar-track{background:var(--dsw-alias-interactive-bg-hover);border-radius:999px}._7D6uKa_columns::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l3);background-clip:content-box;border:2px solid #0000;border-radius:999px}._7D6uKa_columns::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-border-l4);background-clip:content-box}._7D6uKa_column{background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;flex-direction:column;min-height:0;display:flex;overflow:hidden}._7D6uKa_columnHeader{padding:8px var(--dsh-tb-rail);min-height:calc(var(--dsh-tb-card-row) + 18px);flex:none;align-items:center;gap:8px;display:flex}._7D6uKa_columnTitle{color:var(--dsw-alias-label-primary);text-overflow:ellipsis;white-space:nowrap;flex:1;margin:0;font-size:13px;font-weight:700;overflow:hidden}._7D6uKa_columnCount{min-width:0;font-size:12px;line-height:var(--dsh-tb-card-row);color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-interactive-bg-hover);border-radius:999px;flex:none;padding:0 8px}._7D6uKa_statusDot{border-radius:50%;flex:none;width:8px;height:8px}._7D6uKa_statusDot[data-status=backlog]{background:var(--dsw-alias-label-tertiary)}._7D6uKa_statusDot[data-status=todo]{background:var(--dsw-alias-state-business-primary)}._7D6uKa_statusDot[data-status=running]{background:var(--dsw-alias-state-warn-primary)}._7D6uKa_statusDot[data-status=done]{background:var(--dsw-alias-state-success-primary)}._7D6uKa_statusDot[data-status=failed]{background:var(--dsw-alias-state-error-primary)}._7D6uKa_cards{padding:2px var(--dsh-tb-rail) 10px;flex-direction:column;flex:1;gap:8px;min-height:0;display:flex;overflow-y:auto}._7D6uKa_columnEmpty{text-align:center;color:var(--dsw-alias-label-tertiary);padding:24px 0;font-size:12px}._7D6uKa_card{grid-template-columns:var(--dsh-tb-card-stripe) minmax(0, 1fr);column-gap:var(--dsh-tb-card-inset);row-gap:var(--dsh-tb-card-gap);padding:10px calc(var(--dsh-tb-card-stripe) + var(--dsh-tb-card-inset)) 10px 0;text-align:left;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);cursor:pointer;color:var(--dsw-alias-label-primary);border-radius:10px;flex:none;align-content:start;font-family:inherit;transition:box-shadow .12s,border-color .12s,transform .12s;display:grid;position:relative;overflow:hidden}._7D6uKa_card>:not(._7D6uKa_cardOpen){z-index:1;grid-column:2;min-width:0;position:relative}._7D6uKa_card:before{content:\"\";width:var(--dsh-tb-card-stripe);pointer-events:none;background:0 0;position:absolute;top:0;bottom:0;left:0}._7D6uKa_card[data-tone=running]:before{background:var(--dsw-alias-state-warn-primary)}._7D6uKa_card[data-tone=succeeded]:before{background:var(--dsw-alias-state-success-primary)}._7D6uKa_card[data-tone=failed]:before{background:var(--dsw-alias-state-error-primary)}._7D6uKa_card[data-tone=cancelled]:before{background:var(--dsw-alias-label-tertiary)}._7D6uKa_card:hover{box-shadow:var(--dsw-shadow-lv2);border-color:var(--dsw-alias-border-l3);transform:translateY(-1px)}._7D6uKa_card[data-compact]:hover{box-shadow:none;transform:none}._7D6uKa_card[data-status=running]{border-color:var(--dsw-alias-state-warn-primary)}._7D6uKa_cardOpen{z-index:0;border-radius:inherit;cursor:pointer;background:0 0;border:0;margin:0;padding:0;position:absolute;inset:0}._7D6uKa_cardOpen:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:-2px}._7D6uKa_cardTitleRow{align-items:flex-start;gap:6px;min-width:0;display:flex}._7D6uKa_cardKind{font-size:12px;font-weight:600;line-height:var(--dsh-tb-card-row);white-space:nowrap;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover);border-radius:999px;flex:none;padding:0 8px}._7D6uKa_cardTitle{-webkit-line-clamp:2;-webkit-box-orient:vertical;min-width:0;font-size:13px;font-weight:600;line-height:1.4;display:-webkit-box;overflow:hidden}._7D6uKa_card[data-compact]{row-gap:2px;padding-top:6px;padding-bottom:6px}._7D6uKa_card[data-compact] ._7D6uKa_cardTitle{-webkit-line-clamp:1;font-size:12px;font-weight:500}._7D6uKa_cardDecoration{flex:none;align-items:center;gap:4px;display:inline-flex}._7D6uKa_cardDecoration:empty{display:none}._7D6uKa_cardExcerpt{color:var(--dsw-alias-label-secondary);-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:12px;line-height:1.4;display:-webkit-box;overflow:hidden}._7D6uKa_cardMeta{min-height:var(--dsh-tb-card-row);font-size:12px;line-height:var(--dsh-tb-card-row);color:var(--dsw-alias-label-tertiary);flex-wrap:wrap;align-items:center;gap:4px 8px;display:flex}._7D6uKa_cardTime{text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums;flex:auto;min-width:max-content;overflow:hidden}._7D6uKa_cardSchedule{min-width:0;height:var(--dsh-tb-card-row);white-space:nowrap;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover);border-radius:999px;flex:none;align-items:center;gap:4px;padding:0 8px;font-size:12px;line-height:1;display:inline-flex}._7D6uKa_cardRun{height:var(--dsh-tb-card-row);font-size:12px;line-height:var(--dsh-tb-card-row);color:var(--dsw-alias-label-tertiary);flex:none;align-items:center;gap:6px;display:inline-flex}._7D6uKa_cardRun[data-declared]{text-underline-offset:2px;text-decoration:underline dotted}._7D6uKa_cardResult{font-size:12px;font-weight:600;line-height:var(--dsh-tb-card-row);color:var(--dsw-alias-state-warn-primary);background:var(--dsw-alias-state-warn-secondary);border-radius:999px;flex:none;padding:0 8px}._7D6uKa_cardResult[data-result=succeeded]{color:var(--dsw-alias-state-success-primary);background:var(--dsw-alias-state-success-secondary)}._7D6uKa_cardResult[data-result=failed]{color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-state-error-secondary)}._7D6uKa_cardResult[data-result=cancelled]{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover)}._7D6uKa_cardSession{width:var(--dsh-tb-card-row);height:var(--dsh-tb-card-row);color:var(--dsw-alias-state-business-primary);flex:none;justify-content:center;align-items:center;display:inline-flex}._7D6uKa_cardAction{cursor:pointer;background:0 0;border:0;border-radius:6px;padding:0;font-family:inherit;position:relative}._7D6uKa_cardAction:after{content:\"\";width:var(--dsh-tb-hit-size);height:var(--dsh-tb-hit-size);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}._7D6uKa_cardAction:hover{background:var(--dsw-alias-interactive-bg-hover)}._7D6uKa_cardAction:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}._7D6uKa_cardGroup{flex-direction:column;gap:6px;display:flex}._7D6uKa_cardGroupHeader{min-height:var(--dsh-tb-card-row);color:var(--dsw-alias-label-tertiary);align-items:center;gap:6px;padding:4px 0 0;font-size:12px;font-weight:600;display:flex}._7D6uKa_cardGroupCount{font-weight:400}._7D6uKa_cardGroupHeader ._7D6uKa_linkButton{margin-left:auto;font-size:12px}._7D6uKa_sourceGroup{gap:8px}._7D6uKa_sourceGroupHeader{color:var(--dsw-alias-label-secondary)}._7D6uKa_sourceGroupLabel{overflow-wrap:anywhere;flex:auto;min-width:0}._7D6uKa_densityToggle{width:var(--dsh-tb-card-row);height:var(--dsh-tb-card-row);color:var(--dsw-alias-label-tertiary);cursor:pointer;background:0 0;border:0;border-radius:6px;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex;position:relative}._7D6uKa_densityToggle:after{content:\"\";width:var(--dsh-tb-hit-size);height:var(--dsh-tb-hit-size);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}._7D6uKa_densityToggle:hover,._7D6uKa_densityToggle[data-active=true]{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}._7D6uKa_densityToggle:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}._7D6uKa_cardStatus{min-height:var(--dsh-tb-card-row);font-size:12px;line-height:var(--dsh-tb-card-row);color:var(--dsw-alias-label-tertiary);align-items:center;gap:8px;display:flex}._7D6uKa_cardStatusText{flex:0 auto;align-items:center;gap:8px;min-width:0;display:flex}._7D6uKa_cardStatusTrail{flex:none;align-items:center;gap:8px;display:flex}._7D6uKa_cardRuns{font-variant-numeric:tabular-nums;white-space:nowrap}._7D6uKa_cardRunningLabel{text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--dsw-alias-state-warn-primary);flex:0 auto;font-size:12px;overflow:hidden}._7D6uKa_cardSpinnerSlot{width:var(--dsh-tb-card-row);height:var(--dsh-tb-card-row);flex:none;justify-content:center;align-items:center;display:inline-flex}._7D6uKa_cardSpinner{border:2px solid var(--dsw-alias-state-warn-primary);border-top-color:#0000;border-radius:50%;flex:none;width:12px;height:12px;animation:.8s linear infinite _7D6uKa_dshTbSpin}@keyframes _7D6uKa_dshTbSpin{to{transform:rotate(360deg)}}._7D6uKa_primaryButton,._7D6uKa_ghostButton,._7D6uKa_dangerButton,._7D6uKa_iconButton{box-sizing:border-box;height:var(--dsh-tb-control-h);border-radius:var(--dsh-tb-control-radius);cursor:pointer;white-space:nowrap;justify-content:center;align-items:center;gap:6px;font-family:inherit;display:inline-flex}._7D6uKa_primaryButton,._7D6uKa_dangerButton{padding:0 14px;font-size:13px;font-weight:600}._7D6uKa_primaryButton{color:var(--dsw-alias-label-primary-foreground);background:var(--dsw-alias-button-primary-fill);border:1px solid #0000}._7D6uKa_dangerButton{color:var(--dsw-alias-label-primary-foreground);background:var(--dsw-alias-state-error-primary);border:1px solid #0000}._7D6uKa_ghostButton{color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);background:0 0;padding:0 12px;font-size:13px}._7D6uKa_ghostButton[data-active=true]{color:var(--dsw-alias-label-primary-foreground);background:var(--dsw-alias-button-primary-fill);border-color:#0000}._7D6uKa_primaryButton:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}._7D6uKa_ghostButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}._7D6uKa_ghostButton[data-active=true]:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}._7D6uKa_dangerButton:hover:not(:disabled){filter:brightness(1.08)}._7D6uKa_dangerButton:active:not(:disabled){filter:brightness(.94)}._7D6uKa_primaryButton:disabled,._7D6uKa_dangerButton:disabled{opacity:.5;cursor:default}._7D6uKa_ghostButton:disabled{opacity:.45;cursor:default}._7D6uKa_iconButton{width:var(--dsh-tb-icon-size);color:var(--dsw-alias-label-secondary);background:0 0;border:1px solid #0000;padding:0;position:relative}._7D6uKa_iconButton:after{content:\"\";width:var(--dsh-tb-hit-size);height:var(--dsh-tb-hit-size);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}._7D6uKa_iconButton:disabled{opacity:.45;cursor:default}._7D6uKa_linkButton{color:var(--dsw-alias-state-business-primary);cursor:pointer;white-space:nowrap;background:0 0;border:none;padding:0;font-size:12px}._7D6uKa_linkButton:hover{text-decoration:underline}._7D6uKa_modalBackdrop{z-index:1300;background:var(--dsw-alias-bg-mask-1);animation:_7D6uKa_dshTbBackdropIn var(--dsh-tb-motion-enter) var(--dsh-tb-ease) both;justify-content:center;align-items:center;display:flex;position:fixed;inset:0}._7D6uKa_modalBackdrop[data-state=closing]{animation:_7D6uKa_dshTbBackdropOut var(--dsh-tb-motion-close) var(--dsh-tb-ease) both}._7D6uKa_modal,._7D6uKa_detail{animation:_7D6uKa_dshTbSurfaceIn var(--dsh-tb-motion-enter) var(--dsh-tb-ease) both}._7D6uKa_modalBackdrop[data-state=closing] ._7D6uKa_modal,._7D6uKa_modalBackdrop[data-state=closing] ._7D6uKa_detail{animation:_7D6uKa_dshTbSurfaceOut var(--dsh-tb-motion-close) var(--dsh-tb-ease) both}@keyframes _7D6uKa_dshTbBackdropIn{0%{opacity:0}to{opacity:1}}@keyframes _7D6uKa_dshTbBackdropOut{0%{opacity:1}to{opacity:0}}@keyframes _7D6uKa_dshTbSurfaceIn{0%{opacity:0;transform:translateY(8px)scale(.98)}to{opacity:1;transform:none}}@keyframes _7D6uKa_dshTbSurfaceOut{0%{opacity:1;transform:none}to{opacity:0;transform:translateY(8px)scale(.98)}}._7D6uKa_modal{background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);width:min(520px,100vw - 48px);max-height:calc(100vh - 96px);box-shadow:var(--dsw-shadow-lv3);color:var(--dsw-alias-label-primary);border-radius:14px;flex-direction:column;gap:10px;padding:18px;display:flex;overflow:hidden}._7D6uKa_modalTitle{margin:0;font-size:16px;font-weight:700}._7D6uKa_confirmMessage{color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font-size:13px;line-height:1.5}._7D6uKa_modalFooter{justify-content:flex-end;gap:10px;margin-top:4px;display:flex}._7D6uKa_modalHeader{align-items:center;gap:10px;display:flex}._7D6uKa_modalHeader>._7D6uKa_modalTitle{text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;overflow:hidden}._7D6uKa_tagManageList{flex-direction:column;gap:6px;margin:0;padding:0;list-style:none;display:flex}._7D6uKa_tagManageRow{border:1px solid var(--dsw-alias-border-l1);border-radius:var(--dsh-tb-control-radius);flex-wrap:wrap;align-items:center;gap:8px;padding:6px 8px;display:flex}._7D6uKa_tagManageName{text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--dsw-alias-label-primary);flex:auto;font-size:13px;overflow:hidden}._7D6uKa_tagManageCount{color:var(--dsw-alias-label-tertiary);flex:none;font-size:12px}._7D6uKa_tagManageInput{flex:auto;min-width:0}._7D6uKa_tagManageMerge{color:var(--dsw-alias-label-tertiary);flex:1 0 100%;font-size:12px}._7D6uKa_tagCleanup{align-items:center;gap:var(--dsh-tb-control-gap);flex:none;display:flex}._7D6uKa_tagCleanup ._7D6uKa_ghostButton{flex:none}._7D6uKa_helpButton{box-sizing:border-box;width:var(--dsh-tb-control-h);height:var(--dsh-tb-control-h);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);cursor:help;background:0 0;border-radius:50%;flex:none;justify-content:center;align-items:center;padding:0;font-family:inherit;font-size:12px;font-weight:600;line-height:1;display:inline-flex}._7D6uKa_helpButton:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}._7D6uKa_helpTipWrap{flex:none;display:inline-flex;position:relative}._7D6uKa_helpTip{z-index:4;box-sizing:border-box;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);width:max-content;max-width:240px;box-shadow:var(--dsw-shadow-lv3);color:var(--dsw-alias-label-primary);text-align:left;white-space:pre-line;opacity:0;visibility:hidden;pointer-events:none;border-radius:10px;padding:10px 12px;font-size:12px;font-weight:400;line-height:1.5;transition:opacity .12s;position:absolute;top:calc(100% + 8px);left:0}._7D6uKa_helpTipWrap:hover ._7D6uKa_helpTip,._7D6uKa_helpTipWrap:focus-within ._7D6uKa_helpTip{opacity:1;visibility:visible}._7D6uKa_tagCleanupInput{flex:none;width:64px}._7D6uKa_tagCleanupNotice{color:var(--dsw-alias-label-secondary);margin:0;font-size:12px;line-height:1.4}._7D6uKa_modalBody{flex-direction:column;gap:8px;min-height:0;display:flex;overflow-y:auto}._7D6uKa_modalBody>*{flex:none}._7D6uKa_formSection{border:1px solid var(--dsw-alias-separator-primary);border-radius:10px;flex-direction:column;display:flex;overflow:visible}._7D6uKa_formSectionHeader{box-sizing:border-box;width:100%;min-height:28px;color:var(--dsw-alias-label-primary);text-align:left;cursor:pointer;background:0 0;border:0;border-radius:9px;align-items:center;gap:8px;padding:6px 10px;font-family:inherit;font-size:12px;font-weight:600;line-height:16px;display:flex;position:relative}._7D6uKa_formSectionHeader:hover{background:var(--dsw-alias-bg-mask-1)}._7D6uKa_formSection[data-open=true] ._7D6uKa_formSectionHeader{border-radius:9px 9px 0 0}._7D6uKa_formSectionHeader:after{content:\"\";width:var(--dsh-tb-hit-size);height:var(--dsh-tb-hit-size);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}._7D6uKa_formSectionChevron{border-top:4px solid #0000;border-bottom:4px solid #0000;border-left:5px solid var(--dsw-alias-label-tertiary);flex:none;width:0;height:0;margin-left:1px;transition:transform .12s}._7D6uKa_formSection[data-open=true] ._7D6uKa_formSectionChevron{transform:rotate(90deg)}._7D6uKa_formSectionTitle{text-overflow:ellipsis;white-space:nowrap;flex:0 auto;min-width:0;overflow:hidden}._7D6uKa_formSectionSummary{min-width:0;color:var(--dsw-alias-label-tertiary);text-align:right;text-overflow:ellipsis;white-space:nowrap;flex:0 auto;margin-left:auto;font-weight:400;overflow:hidden}._7D6uKa_formSectionBody{border-top:1px solid var(--dsw-alias-separator-primary);flex-direction:column;gap:8px;padding:8px 10px 10px;display:flex}._7D6uKa_formSectionBody[hidden]{display:none}._7D6uKa_field{flex-direction:column;gap:5px;display:flex}._7D6uKa_fieldLabel{color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600}._7D6uKa_input{box-sizing:border-box;min-height:var(--dsh-tb-control-h);color:var(--dsw-alias-label-primary);background:var(--dsw-specific-input-major);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsh-tb-control-radius);resize:vertical;outline:none;padding:6px 10px;font-family:inherit;font-size:13px}._7D6uKa_input:focus{border-color:var(--dsw-alias-state-business-primary)}._7D6uKa_select{box-sizing:border-box;height:var(--dsh-tb-control-h);color:var(--dsw-alias-label-primary);background:var(--dsw-specific-input-major);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsh-tb-control-radius);outline:none;max-width:100%;padding:0 10px;font-family:inherit;font-size:13px}._7D6uKa_input::placeholder{color:var(--dsw-alias-label-tertiary)}._7D6uKa_formError{color:var(--dsw-alias-state-error-primary);margin:0;font-size:12px}._7D6uKa_detail{background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);width:min(960px,100vw - 48px);max-height:calc(100vh - 80px);box-shadow:var(--dsw-shadow-lv3);color:var(--dsw-alias-label-primary);overscroll-behavior:contain;border-radius:14px;flex-direction:column;display:flex;overflow:hidden auto}._7D6uKa_detailHeader{z-index:1;border-bottom:1px solid var(--dsw-alias-separator-primary);flex:none;align-items:center;gap:8px;padding:16px 24px;display:flex;position:relative}._7D6uKa_detailTitle{overflow-wrap:anywhere;flex:1;min-width:0;margin:0;font-size:15px;font-weight:700;line-height:1.4}._7D6uKa_statusBadge{border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);border-radius:999px;flex:none;padding:2px 10px;font-size:12px}._7D6uKa_statusBadge[data-status=running]{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}._7D6uKa_statusBadge[data-status=done]{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}._7D6uKa_statusBadge[data-status=failed]{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}._7D6uKa_detailBody{flex-direction:column;flex:1;gap:16px;min-height:0;padding:16px 24px 24px;display:flex;overflow-y:auto}._7D6uKa_detailColumns{grid-template-columns:minmax(0,1fr);align-items:start;gap:24px;display:grid}._7D6uKa_detailColumn{flex-direction:column;gap:16px;min-width:0;display:flex}._7D6uKa_detailFolds{flex-direction:column;gap:8px;min-width:0;display:flex}._7D6uKa_detailSeat{min-width:0;margin-block:8px;display:block}._7D6uKa_detailSeat:empty{display:none}@media (width>=1024px){._7D6uKa_detailColumns{grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr)}}._7D6uKa_detailSection{flex-direction:column;gap:8px;min-width:0;display:flex}._7D6uKa_detailSection h4{color:var(--dsw-alias-label-secondary);margin:0;font-size:12px;font-weight:700}._7D6uKa_detailText{color:var(--dsw-alias-label-primary);white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font-size:13px;line-height:1.55}._7D6uKa_detailBody ._7D6uKa_scheduleInput,._7D6uKa_detailBody ._7D6uKa_schedulePreset,._7D6uKa_detailBody ._7D6uKa_promptBlock{font-size:13px}._7D6uKa_detailBody ._7D6uKa_scheduleZone,._7D6uKa_detailBody ._7D6uKa_scheduleMeta,._7D6uKa_detailBody ._7D6uKa_cardTag{font-size:12px}._7D6uKa_scheduleToggle{color:var(--dsw-alias-label-primary);cursor:pointer;user-select:none;align-items:center;gap:8px;font-size:13px;display:flex}._7D6uKa_scheduleToggle input{accent-color:var(--dsw-alias-state-business-primary)}._7D6uKa_scheduleRow{align-items:center;gap:8px;display:flex}._7D6uKa_scheduleInput{min-width:0;font-family:var(--dsw-font-markdown-code-block-small);flex:1}._7D6uKa_scheduleInputInvalid,._7D6uKa_scheduleInputInvalid:focus{border-color:var(--dsw-alias-state-error-primary)}._7D6uKa_schedulePreset{box-sizing:border-box;height:var(--dsh-tb-control-h);color:var(--dsw-alias-label-primary);background:var(--dsw-specific-input-major);border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsh-tb-control-radius);outline:none;flex:none;padding:0 8px}._7D6uKa_scheduleZone{color:var(--dsw-alias-label-secondary);align-items:center;gap:8px;display:flex}._7D6uKa_scheduleZone select{flex:1;min-width:0}._7D6uKa_scheduleMeta{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;margin:0}._7D6uKa_promptBlock{line-height:1.5;font-family:var(--dsw-font-markdown-code-block-small);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-markdown-code-block);border:1px solid var(--dsw-alias-border-l1);white-space:pre-wrap;overflow-wrap:anywhere;border-radius:8px;max-height:240px;margin:0;padding:10px 12px;overflow-y:auto}._7D6uKa_clampBody{position:relative}._7D6uKa_clampBody[data-clamped=true]{max-height:160px;overflow:hidden}._7D6uKa_clampBody[data-clamped=true]:after{content:\"\";pointer-events:none;background:linear-gradient(to bottom, transparent, var(--dsw-alias-bg-base));height:44px;position:absolute;bottom:0;left:0;right:0}._7D6uKa_clampToggle{align-self:flex-start}._7D6uKa_executionLog{flex-direction:column;gap:8px;min-width:0;display:flex}._7D6uKa_executionList{flex-direction:column;gap:8px;min-width:0;margin:0;padding:0;list-style:none;display:flex}._7D6uKa_executionExtra{flex-direction:column;gap:8px;min-width:0;display:flex}._7D6uKa_executionRow{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;flex-direction:column;gap:8px;min-width:0;padding:10px 12px;display:flex}._7D6uKa_executionRowHead{flex-wrap:wrap;align-items:center;gap:8px;min-width:0;display:flex}._7D6uKa_executionRowEvidence{flex-direction:column;gap:6px;min-width:0;display:flex}._7D6uKa_executionBadge{color:var(--dsw-alias-state-warn-primary);background:var(--dsw-alias-state-warn-secondary);border-radius:999px;flex:none;padding:1px 8px;font-size:12px;font-weight:600;line-height:18px}._7D6uKa_executionBadge[data-result=succeeded]{color:var(--dsw-alias-state-success-primary);background:var(--dsw-alias-state-success-secondary)}._7D6uKa_executionBadge[data-result=failed]{color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-state-error-secondary)}._7D6uKa_executionBadge[data-result=cancelled]{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover)}._7D6uKa_executionTimes{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;font-size:12px;line-height:1.5}._7D6uKa_executionError{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;font-size:12px;line-height:1.5}._7D6uKa_executionSession{color:var(--dsw-alias-state-business-primary);cursor:pointer;white-space:nowrap;background:0 0;border:none;align-items:center;gap:4px;margin-left:auto;padding:0 2px;font-family:inherit;font-size:12px;display:inline-flex;position:relative}._7D6uKa_executionSession:after{content:\"\";width:100%;height:var(--dsh-tb-hit-size);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}._7D6uKa_executionSession:hover{text-decoration:underline}._7D6uKa_executionDisclosure{align-self:flex-start;align-items:center;gap:6px;display:inline-flex}._7D6uKa_disclosureChevron{width:5px;height:5px;transition:transform .12s var(--dsh-tb-ease);border-bottom:1.5px solid;border-right:1.5px solid;flex:none;transform:rotate(45deg)}._7D6uKa_disclosureChevron[data-open=true]{transform:rotate(225deg)}._7D6uKa_referenceList{flex-direction:column;gap:6px;min-width:0;margin:0;padding:0;list-style:none;display:flex}._7D6uKa_referenceRow{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;font-size:12px}._7D6uKa_menuRoot{flex:none;display:inline-flex;position:relative}._7D6uKa_menuChevron{width:5px;height:5px;transition:transform .12s var(--dsh-tb-ease);border-bottom:1.5px solid;border-right:1.5px solid;flex:none;margin-top:-3px;transform:rotate(45deg)}._7D6uKa_menuChevron[data-open=true]{margin-top:0;transform:rotate(225deg)}._7D6uKa_menuPanel{z-index:20;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);min-width:180px;box-shadow:var(--dsw-shadow-lv2);border-radius:10px;flex-direction:column;padding:4px;display:flex;position:absolute;top:calc(100% + 4px);left:0}._7D6uKa_detailHeader ._7D6uKa_menuPanel{left:auto;right:0}._7D6uKa_menuItem{min-height:var(--dsh-tb-hit-size);color:var(--dsw-alias-label-primary);cursor:pointer;text-align:left;white-space:nowrap;background:0 0;border:none;border-radius:8px;align-items:center;padding:0 10px;font-family:inherit;font-size:13px;display:flex}._7D6uKa_menuItem:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}._7D6uKa_menuItem:disabled{opacity:.45;cursor:default}._7D6uKa_detailFooter{border-top:1px solid var(--dsw-alias-separator-primary);flex:none;align-items:center;gap:8px;padding:16px 24px;display:flex}._7D6uKa_detailMeta{color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;font-size:12px}._7D6uKa_detailFooter>._7D6uKa_detailMeta{margin-left:0}._7D6uKa_detailStamp{text-align:end;margin-left:auto}._7D6uKa_executionExtra,._7D6uKa_detailBody ._7D6uKa_formSectionBody{animation:_7D6uKa_dshTbRowsIn var(--dsh-tb-motion-enter) var(--dsh-tb-ease) both}._7D6uKa_executionExtra[data-execution-fold=closing],._7D6uKa_detailBody ._7D6uKa_formSectionBody[data-state=closing]{animation:_7D6uKa_dshTbRowsOut var(--dsh-tb-motion-close) var(--dsh-tb-ease) both}._7D6uKa_formSectionBody{animation:_7D6uKa_dshTbRowsIn var(--dsh-tb-motion-enter) var(--dsh-tb-ease) both}._7D6uKa_formSectionBody[data-state=closing]{animation:_7D6uKa_dshTbRowsOut var(--dsh-tb-motion-close) var(--dsh-tb-ease) both}@keyframes _7D6uKa_dshTbRowsIn{0%{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}@keyframes _7D6uKa_dshTbRowsOut{0%{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-6px)}}@keyframes _7D6uKa_dshTbFadeIn{0%{opacity:0}to{opacity:1}}@keyframes _7D6uKa_dshTbFadeOut{0%{opacity:1}to{opacity:0}}@media (prefers-reduced-motion:reduce){._7D6uKa_executionExtra,._7D6uKa_detailBody ._7D6uKa_formSectionBody{animation:_7D6uKa_dshTbFadeIn var(--dsh-tb-motion-close) linear both}._7D6uKa_executionExtra[data-execution-fold=closing],._7D6uKa_detailBody ._7D6uKa_formSectionBody[data-state=closing]{animation:_7D6uKa_dshTbFadeOut var(--dsh-tb-motion-close) linear both}._7D6uKa_formSectionBody{animation:_7D6uKa_dshTbFadeIn var(--dsh-tb-motion-close) linear both}._7D6uKa_formSectionBody[data-state=closing]{animation:_7D6uKa_dshTbFadeOut var(--dsh-tb-motion-close) linear both}}._7D6uKa_detailBody ._7D6uKa_formSection{min-width:0;overflow:visible}._7D6uKa_detailBody ._7D6uKa_formSectionHeader{box-sizing:border-box;border-radius:9px;min-height:28px;padding:4px 10px;font-size:12px;line-height:16px;position:relative}._7D6uKa_detailBody ._7D6uKa_formSection[data-open=true] ._7D6uKa_formSectionHeader{border-radius:9px 9px 0 0}._7D6uKa_detailBody ._7D6uKa_formSectionHeader:after{content:\"\";width:var(--dsh-tb-hit-size);height:var(--dsh-tb-hit-size);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}._7D6uKa_detailBody ._7D6uKa_formSectionTitle{text-overflow:ellipsis;white-space:nowrap;flex:0 auto;min-width:0;overflow:hidden}._7D6uKa_detailBody ._7D6uKa_formSectionSummary{flex:0 auto;min-width:0;margin-left:auto}._7D6uKa_detailBody ._7D6uKa_formSectionBody{gap:8px}@container _7D6uKa_task-board-view (width<=768px){._7D6uKa_board{gap:10px;padding:10px}._7D6uKa_boardHeader{flex-wrap:wrap;align-items:center;gap:8px}._7D6uKa_backButton{flex:none}._7D6uKa_boardTitle{flex:auto}._7D6uKa_boardHeader>._7D6uKa_detailMeta{flex:1 0 100%;margin-left:0}._7D6uKa_boardTools{flex-wrap:wrap;flex:1 0 100%;justify-content:flex-start;margin-left:0}._7D6uKa_boardTools>._7D6uKa_search{flex:1 0 100%;min-width:0}._7D6uKa_boardTools>._7D6uKa_projectFilter{flex:auto;min-width:0}._7D6uKa_boardTools>button{flex:1 1 0;min-width:0}._7D6uKa_columns{scroll-snap-type:inline mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;grid-auto-columns:86cqw;gap:10px;padding-inline:2px 14cqw;scroll-padding-inline:2px}._7D6uKa_columns::-webkit-scrollbar{display:none}._7D6uKa_column{scroll-snap-align:start;scroll-snap-stop:always}}@container _7D6uKa_task-board-view (width<=720px){._7D6uKa_boardHeader>._7D6uKa_detailMeta{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}}@container _7D6uKa_task-board-view (width<=600px){._7D6uKa_board{padding-inline:8px}}@media (width<=768px){[data-dsh-taskboard-view]{height:100dvh}._7D6uKa_card,._7D6uKa_primaryButton,._7D6uKa_ghostButton,._7D6uKa_dangerButton,._7D6uKa_iconButton,._7D6uKa_linkButton,._7D6uKa_search,._7D6uKa_input,._7D6uKa_select,._7D6uKa_schedulePreset,._7D6uKa_scheduleToggle{min-height:44px}._7D6uKa_search,._7D6uKa_input,._7D6uKa_select,._7D6uKa_schedulePreset{box-sizing:border-box;font-size:16px}._7D6uKa_modalBackdrop{justify-content:stretch;align-items:stretch;width:100vw;height:100dvh}._7D6uKa_modal,._7D6uKa_detail{box-sizing:border-box;border:0;border-radius:0;width:100vw;height:100dvh;max-height:none}._7D6uKa_modal{padding-top:max(16px, env(safe-area-inset-top));padding-right:max(16px, env(safe-area-inset-right));padding-bottom:max(16px, env(safe-area-inset-bottom));padding-left:max(16px, env(safe-area-inset-left))}._7D6uKa_modalFooter{z-index:1;background:var(--dsw-alias-bg-base);flex-wrap:wrap;padding-top:8px;position:sticky;bottom:0}._7D6uKa_modalFooter>button{flex:120px}._7D6uKa_detailHeader{padding-top:max(16px, env(safe-area-inset-top));padding-right:max(16px, env(safe-area-inset-right));padding-left:max(16px, env(safe-area-inset-left));flex-wrap:wrap}._7D6uKa_detailTitle{min-width:0}._7D6uKa_detailColumns{grid-template-columns:minmax(0,1fr);gap:16px}._7D6uKa_detailColumn{gap:16px}._7D6uKa_detailBody{overscroll-behavior-y:contain;padding-right:max(16px, env(safe-area-inset-right));padding-left:max(16px, env(safe-area-inset-left))}._7D6uKa_detailFooter{padding-right:max(16px, env(safe-area-inset-right));padding-bottom:max(16px, env(safe-area-inset-bottom));padding-left:max(16px, env(safe-area-inset-left));flex-wrap:wrap}._7D6uKa_menuPanel{min-width:200px}._7D6uKa_detailFooter>button{flex:96px}._7D6uKa_detailFooter>._7D6uKa_detailMeta{text-align:end;flex:1 0 100%;margin-left:0}._7D6uKa_scheduleRow{flex-direction:column;align-items:stretch}._7D6uKa_schedulePreset{width:100%}}@media (height<=320px){._7D6uKa_detailHeader{padding-block:max(8px, env(safe-area-inset-top)) 8px}._7D6uKa_detailBody{padding-block:8px 12px}._7D6uKa_detailFooter{padding-block:8px max(8px, env(safe-area-inset-bottom))}}@media (width>=769px) and (height<=320px){._7D6uKa_detail{max-height:calc(100vh - 16px)}}._7D6uKa_primaryButton:focus-visible,._7D6uKa_ghostButton:focus-visible,._7D6uKa_dangerButton:focus-visible,._7D6uKa_iconButton:focus-visible,._7D6uKa_linkButton:focus-visible,._7D6uKa_menuItem:focus-visible,._7D6uKa_executionSession:focus-visible,._7D6uKa_search:focus-visible,._7D6uKa_input:focus-visible,._7D6uKa_select:focus-visible,._7D6uKa_schedulePreset:focus-visible,._7D6uKa_scheduleToggle input:focus-visible,._7D6uKa_formSectionHeader:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}._7D6uKa_primaryButton,._7D6uKa_ghostButton,._7D6uKa_dangerButton,._7D6uKa_iconButton,._7D6uKa_linkButton,._7D6uKa_menuItem,._7D6uKa_executionSession,._7D6uKa_search,._7D6uKa_input,._7D6uKa_select,._7D6uKa_schedulePreset,._7D6uKa_scheduleToggle input,._7D6uKa_formSectionHeader,._7D6uKa_formSectionChevron{transition:background-color .12s,color .12s,border-color .12s,outline-color .12s,box-shadow .12s,transform .12s}._7D6uKa_card:active{box-shadow:var(--dsw-shadow-lv1);transform:translateY(0)}._7D6uKa_primaryButton:active:not(:disabled),._7D6uKa_ghostButton:active:not(:disabled),._7D6uKa_dangerButton:active:not(:disabled),._7D6uKa_iconButton:active:not(:disabled),._7D6uKa_linkButton:active:not(:disabled){transform:translateY(1px)}._7D6uKa_iconButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}._7D6uKa_linkButton:hover:not(:disabled){text-decoration:underline}._7D6uKa_iconButton:disabled,._7D6uKa_linkButton:disabled{opacity:.45;cursor:default}._7D6uKa_search:focus,._7D6uKa_select:focus,._7D6uKa_schedulePreset:focus{border-color:var(--dsw-alias-state-business-primary)}._7D6uKa_scheduleToggle input{margin:0}@media (prefers-reduced-motion:reduce){._7D6uKa_card,._7D6uKa_primaryButton,._7D6uKa_ghostButton,._7D6uKa_dangerButton,._7D6uKa_iconButton,._7D6uKa_linkButton,._7D6uKa_menuItem,._7D6uKa_executionSession,._7D6uKa_disclosureChevron,._7D6uKa_menuChevron,._7D6uKa_search,._7D6uKa_input,._7D6uKa_select,._7D6uKa_schedulePreset,._7D6uKa_scheduleToggle input,._7D6uKa_formSectionHeader,._7D6uKa_formSectionChevron{transition:none}._7D6uKa_cardSpinner{animation:none}._7D6uKa_modalBackdrop,._7D6uKa_modal,._7D6uKa_detail{animation:_7D6uKa_dshTbBackdropIn var(--dsh-tb-motion-close) linear both}._7D6uKa_modalBackdrop[data-state=closing],._7D6uKa_modalBackdrop[data-state=closing] ._7D6uKa_modal,._7D6uKa_modalBackdrop[data-state=closing] ._7D6uKa_detail{animation:_7D6uKa_dshTbBackdropOut var(--dsh-tb-motion-close) linear both}}._7D6uKa_cardTags{flex-wrap:wrap;gap:4px;display:flex}._7D6uKa_cardTags:empty{display:none}._7D6uKa_cardTag{border:1px solid var(--dsh-task-tag-border);background:var(--dsh-task-tag-fill);max-width:100%;color:var(--dsw-alias-label-primary);text-overflow:ellipsis;white-space:nowrap;border-radius:999px;padding:0 8px;font-size:12px;line-height:1.5;overflow:hidden}._7D6uKa_tagFilter{flex-wrap:wrap;flex:none;align-items:center;gap:8px;margin:0;display:flex}._7D6uKa_tagFilterLabel{color:var(--dsw-alias-label-tertiary);font-size:12px}._7D6uKa_tagChip{border:1px solid var(--dsh-task-tag-border);color:var(--dsw-alias-label-secondary);cursor:pointer;font-family:inherit;font-size:12px;line-height:var(--dsh-tb-card-row);background:0 0;border-radius:999px;padding:1px 9px;position:relative}._7D6uKa_tagChip:after{content:\"\";width:var(--dsh-tb-hit-size);height:var(--dsh-tb-hit-size);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}._7D6uKa_tagChip:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}._7D6uKa_tagChip[data-active=true]{background:var(--dsh-task-tag-fill);color:var(--dsw-alias-label-primary)}._7D6uKa_cardTag[data-tag-tone=\"0\"],._7D6uKa_tagChip[data-tag-tone=\"0\"]{--dsh-task-tag-fill:#4e93e82e;--dsh-task-tag-border:#4e93e866}._7D6uKa_cardTag[data-tag-tone=\"1\"],._7D6uKa_tagChip[data-tag-tone=\"1\"]{--dsh-task-tag-fill:#2ea36a2e;--dsh-task-tag-border:#2ea36a66}._7D6uKa_cardTag[data-tag-tone=\"2\"],._7D6uKa_tagChip[data-tag-tone=\"2\"]{--dsh-task-tag-fill:#d08a2a2e;--dsh-task-tag-border:#d08a2a66}._7D6uKa_cardTag[data-tag-tone=\"3\"],._7D6uKa_tagChip[data-tag-tone=\"3\"]{--dsh-task-tag-fill:#b456c82e;--dsh-task-tag-border:#b456c866}._7D6uKa_cardTag[data-tag-tone=\"4\"],._7D6uKa_tagChip[data-tag-tone=\"4\"]{--dsh-task-tag-fill:#cf5f7a2e;--dsh-task-tag-border:#cf5f7a66}._7D6uKa_cardTag[data-tag-tone=\"5\"],._7D6uKa_tagChip[data-tag-tone=\"5\"]{--dsh-task-tag-fill:#4a9fb52e;--dsh-task-tag-border:#4a9fb566}._7D6uKa_fieldHint{color:var(--dsw-alias-label-tertiary);margin:0;font-size:12px;line-height:1.4}._7D6uKa_tagRow{align-items:center;gap:6px;display:flex}._7D6uKa_tagRow ._7D6uKa_input{flex:1 1 0;min-width:0}._7D6uKa_tagRow ._7D6uKa_ghostButton{flex:none}._7D6uKa_tagAddButton{align-self:flex-start}._7D6uKa_attachmentDrop{border:1px dashed var(--dsw-alias-border-secondary);border-radius:8px;flex-wrap:wrap;align-items:center;gap:8px;margin-top:6px;padding:10px 12px;display:flex}._7D6uKa_attachmentDrop[data-state=active]{border-color:var(--dsw-alias-border-focus);background:var(--dsw-alias-surface-raised)}._7D6uKa_attachmentDropHint{min-width:0;color:var(--dsw-alias-label-tertiary);flex:12em;font-size:12px;line-height:1.4}._7D6uKa_attachmentList{flex-direction:column;gap:6px;margin:8px 0 0;padding:0;list-style:none;display:flex}._7D6uKa_attachmentRow{border:1px solid var(--dsw-alias-border-subtle);border-radius:6px;align-items:center;gap:8px;padding:4px 6px;display:flex}._7D6uKa_attachmentThumb{object-fit:cover;background:var(--dsw-alias-surface-raised);border-radius:4px;flex:none;width:40px;height:40px}._7D6uKa_attachmentName{overflow-wrap:anywhere;flex:1 1 0;min-width:0;font-size:13px;line-height:1.4}._7D6uKa_attachmentMeta{color:var(--dsw-alias-label-tertiary);font-size:12px}._7D6uKa_projectFilter{flex:none;align-items:center;gap:6px;display:flex}._7D6uKa_projectFilterLabel{color:var(--dsw-alias-label-secondary);white-space:nowrap;font-size:12px}._7D6uKa_projectDialog{background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:10px;flex-direction:column;flex:none;gap:8px;margin-bottom:8px;padding:10px 12px;display:flex}._7D6uKa_projectDialogActions{justify-content:flex-end;gap:8px;display:flex}._7D6uKa_aiParse{background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:10px;flex-direction:column;gap:6px;padding:10px 12px;display:flex}._7D6uKa_aiParseRow{align-items:center;gap:8px;display:flex}._7D6uKa_aiParseRow ._7D6uKa_select{flex:1 1 0;min-width:0}._7D6uKa_aiParseRow ._7D6uKa_ghostButton,._7D6uKa_aiParseRow ._7D6uKa_primaryButton{flex:none}._7D6uKa_cardSubtask{background:var(--dsw-alias-interactive-bg-hover);max-width:100%;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:var(--dsh-tb-card-row);text-overflow:ellipsis;white-space:nowrap;border-radius:999px;padding:0 8px;overflow:hidden}._7D6uKa_cardSubtask[data-tone=failed]{color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-state-error-secondary)}._7D6uKa_cardSubtask[data-tone=running]{color:var(--dsw-alias-state-warn-primary);background:var(--dsw-alias-state-warn-secondary)}._7D6uKa_cardSubtask[data-tone=done]{color:var(--dsw-alias-state-success-primary);background:var(--dsw-alias-state-success-secondary)}._7D6uKa_subtaskList{flex-direction:column;gap:6px;margin:0;padding:0;list-style:none;display:flex}._7D6uKa_subtaskRow{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;flex-wrap:wrap;align-items:center;gap:10px;padding:6px 10px;display:flex}._7D6uKa_subtaskRow ._7D6uKa_linkButton:first-child{text-align:left;overflow-wrap:anywhere;flex:auto;min-width:0}._7D6uKa_subtaskAddRow{flex-wrap:wrap;gap:8px;display:flex}._7D6uKa_pickList{flex-direction:column;gap:6px;max-height:320px;margin:0;padding:0;list-style:none;display:flex;overflow-y:auto}._7D6uKa_pickRow{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;align-items:center;gap:10px;padding:6px 10px;display:flex}._7D6uKa_pickTitle{min-width:0;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;flex:auto;font-size:13px}" },
		"packages/dsh-task-board/src/client/board/task-markdown.module.css": { text: () => ".o4zLLq_markdownRoot{color:var(--dsw-alias-label-primary);overflow-wrap:anywhere;font-size:13px;line-height:1.55}.o4zLLq_markdownRoot>:first-child{margin-top:0}.o4zLLq_markdownRoot>:last-child{margin-bottom:0}.o4zLLq_paragraph{margin:0 0 8px;line-height:1.55}.o4zLLq_heading1,.o4zLLq_heading2,.o4zLLq_heading3,.o4zLLq_heading4,.o4zLLq_heading5,.o4zLLq_heading6{color:var(--dsw-alias-label-primary);margin:12px 0 6px;font-weight:600;line-height:1.35}.o4zLLq_heading1{font-size:16px;font-weight:700}.o4zLLq_heading2{font-size:16px;font-weight:600}.o4zLLq_heading3{font-size:13px;font-weight:600}.o4zLLq_heading4{color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:600}.o4zLLq_heading5{color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:500}.o4zLLq_heading6{color:var(--dsw-alias-label-tertiary);font-size:13px;font-weight:500}.o4zLLq_list{margin:0 0 8px;padding-left:20px}.o4zLLq_listItem{margin:2px 0}.o4zLLq_taskItem{align-items:baseline;gap:6px;margin-left:-18px;list-style-type:none;display:flex}.o4zLLq_taskCheckbox{cursor:default;vertical-align:middle;margin:0}.o4zLLq_codeBlock{font-size:12px;line-height:1.45;font-family:var(--dsw-font-markdown-code-block-small,monospace);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-markdown-code-block,#0000000d);border:1px solid var(--dsw-alias-border-l1,#0000001a);white-space:pre-wrap;overflow-wrap:anywhere;border-radius:6px;margin:8px 0;padding:8px 10px;overflow-x:auto}.o4zLLq_inlineCode{font-size:12px;font-family:var(--dsw-font-markdown-code-block-small,monospace);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-markdown-code-block,#0000000d);border:1px solid var(--dsw-alias-border-l1,#0000001a);border-radius:4px;padding:1px 4px}.o4zLLq_link{color:var(--dsw-alias-brand-primary,#3b82f6);text-underline-offset:2px;text-decoration:underline}.o4zLLq_link:hover{opacity:.85}.o4zLLq_imagePlaceholder{color:var(--dsw-alias-label-secondary,#666);background:var(--dsw-alias-bg-subtle,#0000000a);border:1px dashed var(--dsw-alias-border-l1,#00000026);border-radius:4px;padding:2px 6px;font-size:12px;display:inline-block}.o4zLLq_blockquote{border-left:3px solid var(--dsw-alias-border-l1,#ccc);color:var(--dsw-alias-label-secondary,#666);margin:8px 0;padding-left:10px}.o4zLLq_table{border-collapse:collapse;width:100%;margin:8px 0;font-size:12px}.o4zLLq_table th,.o4zLLq_table td{border:1px solid var(--dsw-alias-border-l1,#0000001a);text-align:left;padding:6px 8px}.o4zLLq_table th{background:var(--dsw-alias-bg-subtle,#00000008);font-weight:600}" },
		"packages/dsh-task-board/src/client/settings-card.module.css": { text: () => ".Jh0q7G_card{--settings-card-radius:12px;--settings-card-header-pad:16px;--settings-card-header-gap:13px;--settings-card-title-size:15px;--settings-card-description-size:13px;--settings-card-body-inset:16px;--settings-card-motion:.18s;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:var(--settings-card-radius);list-style:none;transition:border-color .16s,background .16s}.Jh0q7G_card:hover{border-color:var(--dsw-alias-label-dimmed)}.Jh0q7G_cardOpen{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-label-dimmed)}.Jh0q7G_cardNested{--settings-card-radius:10px;--settings-card-header-pad:10px 12px;--settings-card-header-gap:10px;--settings-card-title-size:13px;--settings-card-description-size:12px;--settings-card-body-inset:12px}.Jh0q7G_cardNested .Jh0q7G_description{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.Jh0q7G_header{appearance:none;box-sizing:border-box;width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;border-radius:var(--settings-card-radius);align-items:center;gap:var(--settings-card-header-gap);padding:var(--settings-card-header-pad);background:0 0;border:0;display:flex}.Jh0q7G_header:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}.Jh0q7G_headerStatic{box-sizing:border-box;border-radius:var(--settings-card-radius);align-items:center;gap:var(--settings-card-header-gap);width:100%;padding:var(--settings-card-header-pad);display:flex}.Jh0q7G_headText{flex-direction:column;flex:1;gap:4px;min-width:0;display:flex}.Jh0q7G_mark{background:var(--dsw-alias-bg-module-platform);width:34px;height:34px;color:var(--dsw-alias-label-secondary);border-radius:10px;flex:none;place-items:center;transition:color .16s;display:grid}.Jh0q7G_header:hover .Jh0q7G_mark,.Jh0q7G_cardOpen .Jh0q7G_mark{color:var(--dsw-alias-label-primary)}.Jh0q7G_name{color:var(--dsw-alias-label-primary);font-size:var(--settings-card-title-size);font-weight:600;line-height:1.4}.Jh0q7G_description{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}.Jh0q7G_headerAction{flex:none;align-items:center;display:inline-flex}.Jh0q7G_chevron{color:var(--dsw-alias-label-tertiary);flex:none;width:16px;height:16px;transition:transform .16s,color .16s}.Jh0q7G_header:hover .Jh0q7G_chevron{color:var(--dsw-alias-label-secondary)}.Jh0q7G_chevronOpen{transform:rotate(180deg)}.Jh0q7G_disclosure{opacity:0;transition:grid-template-rows var(--settings-card-motion) ease, opacity var(--settings-card-motion) ease;grid-template-rows:0fr;display:grid}.Jh0q7G_disclosure[data-state=collapsed],.Jh0q7G_disclosure[data-state=entering],.Jh0q7G_disclosure[data-state=closing]{overflow:hidden}.Jh0q7G_disclosure[data-state=entering],.Jh0q7G_disclosure[data-state=shown]{opacity:1;grid-template-rows:1fr}.Jh0q7G_disclosure>.Jh0q7G_body{min-height:0}.Jh0q7G_body{border-top:1px solid var(--dsw-alias-border-l2);margin:0 var(--settings-card-body-inset);padding-bottom:8px;container:Jh0q7G_settings-card/inline-size}.Jh0q7G_readOnly{color:var(--dsw-alias-label-secondary);margin:12px 0 0;font-size:12px;line-height:1.5}.Jh0q7G_notExposed{color:var(--dsw-alias-state-warn-primary);margin:12px 0 0;font-size:12px;line-height:1.5}.Jh0q7G_failed{color:var(--dsw-alias-state-error-primary,#b42318);overflow-wrap:anywhere;margin:8px 0 4px;font-size:12px;line-height:18px}.Jh0q7G_field{grid-template-columns:minmax(0,1fr) fit-content(50%);grid-template-areas:\"Jh0q7G_head Jh0q7G_control\"\"Jh0q7G_hint Jh0q7G_control\";align-items:center;gap:4px 24px;padding:16px 0;display:grid}.Jh0q7G_field>.Jh0q7G_head{grid-area:Jh0q7G_head}.Jh0q7G_field>:is(.Jh0q7G_hint,.Jh0q7G_invalid){grid-area:Jh0q7G_hint}.Jh0q7G_field>:not(.Jh0q7G_head,.Jh0q7G_hint,.Jh0q7G_invalid){grid-area:Jh0q7G_control;justify-self:end;max-width:100%}.Jh0q7G_field+.Jh0q7G_field{border-top:1px solid var(--dsw-alias-border-l2)}.Jh0q7G_head{align-items:center;gap:8px;display:flex}.Jh0q7G_label{min-width:0;color:var(--dsw-alias-label-primary);flex:1;font-size:14px;font-weight:400;line-height:22px}.Jh0q7G_badges{align-items:center;gap:8px;display:inline-flex}.Jh0q7G_badge{white-space:nowrap;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);border-radius:999px;padding:1px 8px;font-size:11px;font-weight:500;line-height:17px}.Jh0q7G_reset{font:inherit;color:var(--dsw-alias-label-secondary);cursor:pointer;background:0 0;border:none;padding:0;font-size:12px;line-height:1.5}.Jh0q7G_reset:hover:not(:disabled){color:var(--dsw-alias-label-primary)}.Jh0q7G_reset:disabled{cursor:default}.Jh0q7G_reset:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}.Jh0q7G_segmentGroup{background:color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);border-radius:8px;flex-wrap:wrap;align-items:center;gap:2px;padding:2px;display:inline-flex;position:relative}.Jh0q7G_segment{appearance:none;color:var(--dsw-alias-label-secondary);font:inherit;white-space:nowrap;cursor:pointer;background:0 0;border:0;border-radius:7px;margin:0;padding:3px 12px;font-size:13px;font-weight:500;line-height:18px;transition:background-color .12s,color .12s}.Jh0q7G_segment:hover:not(:disabled):not([data-active]){color:var(--dsw-alias-label-primary)}.Jh0q7G_segmentGroup:not([data-pill])>.Jh0q7G_segment[data-active],.Jh0q7G_segmentGroup[data-pill]:before{background:var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-3));box-shadow:0 1px 2px #14141314}body[data-ds-dark-theme] .Jh0q7G_segmentGroup:not([data-pill])>.Jh0q7G_segment[data-active],body[data-ds-dark-theme] .Jh0q7G_segmentGroup[data-pill]:before{box-shadow:none;background:#ffffff24}.Jh0q7G_segment[data-active]{color:var(--dsw-alias-label-primary)}.Jh0q7G_segmentGroup[data-pill]:before{content:\"\";width:var(--segment-pill-w,0px);height:var(--segment-pill-h,0px);transform:translate(var(--segment-pill-x,0px), var(--segment-pill-y,0px));pointer-events:none;border-radius:7px;transition:transform .24s cubic-bezier(.22,.61,.36,1),width .24s cubic-bezier(.22,.61,.36,1),height .24s cubic-bezier(.22,.61,.36,1);position:absolute;top:0;left:0}.Jh0q7G_segmentGroup>*{z-index:1;position:relative}.Jh0q7G_segment:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}.Jh0q7G_segment:disabled{cursor:not-allowed;opacity:.45}.Jh0q7G_segmentGroup[data-pill]:has(>.Jh0q7G_segment:disabled):before{opacity:.45}.Jh0q7G_input,.Jh0q7G_select{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);height:34px;font:inherit;color:var(--dsw-alias-label-primary);border-radius:8px;padding:0 12px;font-size:13px;line-height:1.5}.Jh0q7G_input:focus-visible,.Jh0q7G_select:focus-visible{border-color:var(--dsw-alias-brand-primary);outline:none}.Jh0q7G_input:disabled,.Jh0q7G_select:disabled{color:var(--dsw-alias-label-tertiary);cursor:default}.Jh0q7G_inputInvalid{border:1px solid var(--dsw-alias-state-error-primary,#b42318);background:var(--dsw-alias-bg-layer-3);height:34px;font:inherit;color:var(--dsw-alias-label-primary);border-radius:8px;padding:0 12px;font-size:13px;line-height:1.5}.Jh0q7G_inputInvalid:focus-visible{outline:2px solid var(--dsw-alias-state-error-primary,#b42318);outline-offset:1px;border-color:var(--dsw-alias-state-error-primary,#b42318)}.Jh0q7G_field>:is(.Jh0q7G_input,.Jh0q7G_inputInvalid,.Jh0q7G_select,.Jh0q7G_selectWrap,.Jh0q7G_rangeAnchor){box-sizing:border-box;width:220px}.Jh0q7G_rangeAnchor>:is(.Jh0q7G_input,.Jh0q7G_inputInvalid){box-sizing:border-box;width:100%}@container Jh0q7G_settings-card (width<=440px){.Jh0q7G_field{grid-template-columns:minmax(0,1fr);grid-template-areas:\"Jh0q7G_head\"\"Jh0q7G_hint\"\"Jh0q7G_control\";row-gap:8px}.Jh0q7G_field>:not(.Jh0q7G_head,.Jh0q7G_hint,.Jh0q7G_invalid){justify-self:start}.Jh0q7G_field>:is(.Jh0q7G_input,.Jh0q7G_inputInvalid,.Jh0q7G_select,.Jh0q7G_selectWrap,.Jh0q7G_rangeAnchor){justify-self:stretch;width:auto}}.Jh0q7G_selectWrap{position:relative}.Jh0q7G_selectButton{appearance:none;text-align:left;cursor:pointer;justify-content:space-between;align-items:center;gap:8px;width:100%;display:flex}.Jh0q7G_selectLabel{text-overflow:ellipsis;white-space:nowrap;min-width:0;overflow:hidden}.Jh0q7G_selectChevron{color:var(--dsw-alias-label-tertiary);flex:none;transition:transform .16s}.Jh0q7G_selectChevronOpen{transform:rotate(180deg)}.Jh0q7G_selectPopup{z-index:40;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);max-height:240px;box-shadow:0 8px 24px var(--dsw-alias-bg-mask-2);opacity:0;border-radius:8px;flex-direction:column;padding:4px;transition:opacity .1s,transform .1s;display:flex;position:absolute;top:calc(100% + 4px);left:0;right:0;overflow-y:auto;transform:translateY(-4px)}.Jh0q7G_selectPopupOpen{opacity:1;transform:none}.Jh0q7G_selectPopupClose{opacity:0;pointer-events:none;transform:translateY(-4px)}.Jh0q7G_rangeAnchor{display:inline-flex;position:relative}.Jh0q7G_rangeBubble{z-index:40;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);width:220px;box-shadow:0 8px 24px var(--dsw-alias-bg-mask-2);opacity:0;visibility:hidden;border-radius:10px;padding:10px 12px 6px;transition:opacity .12s,transform .12s,visibility 0s linear .12s;position:absolute;right:0}.Jh0q7G_rangeBubble[data-side=above]{bottom:calc(100% + 6px);transform:translateY(4px)}.Jh0q7G_rangeBubble[data-side=below]{top:calc(100% + 6px);transform:translateY(-4px)}.Jh0q7G_rangeBubble[data-open]{opacity:1;visibility:visible;transition:opacity .12s,transform .12s,visibility;transform:none}.Jh0q7G_rangeSlider{appearance:none;cursor:pointer;background:0 0;width:100%;height:18px;margin:0;display:block}.Jh0q7G_rangeSlider::-webkit-slider-runnable-track{background:linear-gradient(to right, var(--dsw-alias-brand-primary) var(--range-fill,0%), color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent) var(--range-fill,0%));border-radius:999px;height:4px}.Jh0q7G_rangeSlider::-moz-range-track{background:color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent);border-radius:999px;height:4px}.Jh0q7G_rangeSlider::-moz-range-progress{background:var(--dsw-alias-brand-primary);border-radius:999px;height:4px}.Jh0q7G_rangeSlider::-webkit-slider-thumb{appearance:none;background:#fff;border:0;border-radius:50%;width:14px;height:14px;margin-top:-5px;transition:transform .12s;box-shadow:0 0 0 1px #0000001f,0 1px 3px #00000040}.Jh0q7G_rangeSlider::-moz-range-thumb{background:#fff;border:0;border-radius:50%;width:14px;height:14px;box-shadow:0 0 0 1px #0000001f,0 1px 3px #00000040}.Jh0q7G_rangeSlider:active::-webkit-slider-thumb{transform:scale(1.15)}.Jh0q7G_rangeSlider:focus-visible{outline:none}.Jh0q7G_rangeSlider:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}.Jh0q7G_rangeSlider:disabled{cursor:not-allowed}.Jh0q7G_rangeEnds{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;justify-content:space-between;margin-top:2px;font-size:11px;line-height:16px;display:flex}.Jh0q7G_selectOption{color:var(--dsw-alias-label-primary);cursor:pointer;white-space:nowrap;text-overflow:ellipsis;border-radius:6px;flex-shrink:0;padding:6px 10px;font-size:13px;line-height:1.5;overflow:hidden}.Jh0q7G_selectOption:hover,.Jh0q7G_selectOptionActive{background:var(--dsw-alias-interactive-bg-hover)}.Jh0q7G_selectOptionSelected{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);font-weight:500}.Jh0q7G_invalid{color:var(--dsw-alias-state-error-primary,#b42318);margin:0;font-size:12px;line-height:18px}.Jh0q7G_hint{color:var(--dsw-alias-label-secondary);margin:0;font-size:12px;line-height:18px}.Jh0q7G_toggle{appearance:none;cursor:pointer;font:inherit;background:0 0;border:0;border-radius:999px;align-items:center;margin:0;padding:0;display:inline-flex}.Jh0q7G_toggleTrack{background:var(--dsw-alias-label-dimmed);border-radius:999px;flex:none;width:36px;height:20px;transition:background-color .18s;position:relative}.Jh0q7G_toggleThumb{--toggle-travel:16px;--toggle-overshoot:1px;background:var(--dsw-alias-bg-layer-3);border-radius:50%;width:16px;height:16px;transition:translate .18s;position:absolute;top:2px;left:2px;translate:0;box-shadow:0 1px 2px #1414132e}.Jh0q7G_toggle[aria-checked=true] .Jh0q7G_toggleTrack{background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-label-primary))}.Jh0q7G_toggle[aria-checked=true] .Jh0q7G_toggleThumb{translate:var(--toggle-travel) 0;background:var(--dsw-alias-label-primary-foreground,var(--dsw-alias-bg-layer-3))}.Jh0q7G_toggle[data-moved][aria-checked=true] .Jh0q7G_toggleThumb{animation:.35s cubic-bezier(.34,1.45,.64,1) both Jh0q7G_toggle-on}.Jh0q7G_toggle[data-moved][aria-checked=false] .Jh0q7G_toggleThumb{animation:.35s cubic-bezier(.34,1.45,.64,1) both Jh0q7G_toggle-off}@keyframes Jh0q7G_toggle-on{0%{translate:0}55%{translate:calc(var(--toggle-travel) + var(--toggle-overshoot)) 0}80%,to{translate:var(--toggle-travel) 0}}@keyframes Jh0q7G_toggle-off{0%{translate:var(--toggle-travel) 0}55%{translate:calc(0px - var(--toggle-overshoot)) 0}80%,to{translate:0}}.Jh0q7G_toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}.Jh0q7G_toggle:disabled{opacity:.45;cursor:not-allowed}@media (prefers-reduced-motion:reduce){.Jh0q7G_card,.Jh0q7G_header,.Jh0q7G_mark,.Jh0q7G_chevron,.Jh0q7G_chevronOpen,.Jh0q7G_rangeBubble,.Jh0q7G_selectChevron,.Jh0q7G_selectChevronOpen,.Jh0q7G_selectPopup,.Jh0q7G_toggleTrack,.Jh0q7G_toggleThumb{transition:none}.Jh0q7G_toggle[data-moved] .Jh0q7G_toggleThumb{animation:none}.Jh0q7G_disclosure{transition-property:opacity}}" }
	} })
});

//# sourceMappingURL=client.js.map