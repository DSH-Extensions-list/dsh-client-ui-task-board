# dsh-task-board · DeepSeek Harness (DSH) Automatic化Task Board与 Cron scheduled调度插件

[English](README.md) | Chinese

<p align="center">
  <img src="https://img.shields.io/npm/v/@linxin666/dsh-task-board?style=flat-square" alt="Version">
  &nbsp;
  <img src="https://img.shields.io/badge/DSH-%3E%3D0.2.3--alpha.2-4c6ef5?style=flat-square&amp;labelColor=454a54" alt="DSH">
  &nbsp;
  <img src="https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square" alt="License">
</p>

<p align="center">
  <strong>DeepSeek Harness（DSH）官方 Web GUI 与桌面客户端Automatic化任务管理与长程后台Run引擎</strong><br>
  <em>Host 权威事务账本 · 父卡自治派发subtask · 离线 Cron 与防休眠电源保护 · GitHub Issue-to-PR 闭环</em>
</p>

一个高可用、可热插拔的 DeepSeek Harness (DSH) Web GUI 与官方桌面客户端任务Automatic化插件，提供 Host 权威任务账本、真实 DSH SessionAutomatic化Run、Cron expression后台scheduled调度、跨Platformempty闲睡眠保护与父卡自治派发subtask。用户none需常驻浏览器，即可在后台none experts值守运行代码巡检、健康检查与scheduledAutomatic化流水线。插件只通过 `cordis.patch.yml` 与 profile 机制Mount，零Edited侵入 DSH 官方源码。

- 宿主权威架构与离线后台Run：浏览器仅为异步视图，Close页面或断网不影响 Host 调度、SessionRun与原子账本结算；Built-in跨Platform防休眠电源管理（macOS/Windows/Linux），允许Display器息屏同时阻止整机闲置休眠，确保none experts值守长程Automatic化。
- 树状subtask的父卡自治派发：任务可以带subtask，深度按部署设置 1 到 3 层。Run一张卡只On它自己的一个Session：Host 不为subtaskOn任何Session，这个Session自己用 `task_board_get` 读子卡、用 `subagent` 按依赖顺序派发、完工前用 `task_board_manage` Backfill结论。还有未completedsubtask时，这runs改用梁神（liangshen）派发Preset。
- 全Automatic GitHub 闭环、frozen交接与智能Tools面：none缝双向同步 GitHub Issues，Automatic驱动 Agent 修复并Createlinks PR；支持 `<<<FREEZE` Session上下文安全快照与Handover bundle；提供 8 项面向Model的原生Tools，支持 Agent 自主规划与外部Run结果登Memory。

## 功能

卡片保留More行Title、DescriptionPreview及可见的元Data。Preview去除 Markdown 标Memory，Details中的Description与 Prompt 按安全 Markdown 渲染，不Run原始 HTML 或Automatic加载远程Image；超过约八行的content默认按Pin高度钳制并带渐隐提示，点「Show more」展On、可再Collapse，未超出的content原样渲染且none切换按钮。任务原文保持不变。TitleOn头的方括号前缀（如 `[Bug]:`）渲染为Type徽章，DescriptionPreviewSkipped Issue 表单的模板content（勾选列表、小节Title、empty字段占位），存在摘要类小节时优先取它。卡片左侧色条Display最近一runs（运行中、Done、Failed、Cancel）；所在列与该runsmixed的卡片标注为set by hand。每列Display能区分卡片的时间——Backlog/To Do为Create时间、运行中为On始时间、Done/Failed为结算时间——按 Host Time zone读取。最近一runs的Session可直接从卡片Open。每个列头都可切换紧凑单行卡片（Done列默认紧凑，选择Save在浏览器中）。五个主列与Archived先按提供方Source分Group——GitHub Display完整 `owner/repository`——未被提供方认领的卡片进入「Local tasks」Group；SourceGroup按NameSort，折叠选择按浏览器Save。Done的SourceGroup默认折叠，Other主列与ArchivedExpanded by default，Search总会露出命中的分Group。Done、Failed与Archived在每个SourceGroup内部再按「Today / Last 7 days / Earlier」分Group，该Source超过 30 张卡时折叠最早一Group，Search时不折叠。

- **Task Board UI**：看板yes shell 自己的中栏Panel——它像桌面版【插件】页那样，向 shell 的官方侧栏Panel列表贡献一行、向布局的中栏座位贡献一页，因此行的几何、选中高亮、折叠 rail、Tags与language切换都由 shell 统一负责；看板提供五列布局、Search、Task Detail、Archived/Restore、Run历史和RunSession跳转。五列都可以手工切换：拖拽卡片或从Details页的「Move to…」菜单切换Status，只写列、不产生Execution History——「Done」「Failed」声明工作在受追踪的Run之外结束（或Failed），「In Progress」则表示工作正在进行但没有对应Session；真正在Running的卡片在结算前拒绝任何移动。Archived任务除Restore、Deleted和view transcript 外保持Read-only，Restore前不能Manual或scheduledRun。
- **两个互补的Automatic化入口**：shell 官方「Automatic化任务」页管理 Host Schedule 服务里的提醒与scheduled提示；「Task Board」管理卡片、subtask、真实SessionRun、cron 与Run历史。两个入口同时保留，用户可按任务形态选择，看板不会隐藏或接管官方页面。
- **Task Detail的布局与折叠**：Task Detail在宽视口上yes双栏——左栏yes任务本身（Description、Run Prompt、Tags、subtask、Frozen snapshot、Handover bundle），右栏yes这runs会怎么跑（Execution Settings、Scheduled Runs、Execution History、Status）；窄视口按同一顺序退回单栏。Execution Settings里的Workspace、Agent preset、Permission、Model与Reasoning effort常驻可见，Session复用（同一ConversationContinue）收进一行「Run Mode」，Collapse时在行上回显yesno已Turn on，因此不展On也知道这张卡会怎么跑。Scheduled Runs与Execution History各占一行折叠：scheduled行说明yesnoEnable与下writes触发时刻，Execution History行说明writes数与最近一writes结果，Records本身默认只列最近五writes，展On才看All。PermissionConfirm门与当前Status不折叠。视图内字号只有三档（Title、Body、元信息），Status与结果徽标共用一套填充色槽位，折叠行与按钮的命中区不小于 44 像素。
- **续接卡片（Data面）**：New Task时可粘贴SessionOutput的 `<<<FREEZE … >>>FREEZE` frozen块，解析为「Goal/Progress/Next」快照随任务持久化（v3 账本）；卡片带frozen徽标，Details页可读完整快照与frozen时间，Search覆盖快照文本，Archived/Restore与普通任务一致。快照在protocol层复用frozen安全门：敏感模式AutomaticReplace为 `[REDACTED]` 并标Memory、以 `/` On头的命令行整体拒绝、每字段 8 KiB 上限。
- **Handover bundle与PermissionConfirm门**：续接卡片可附Handover bundle——钉住三元Group（Workspace/agent Preset/Permission）加Docs与脚本References。Run时Handover bundle三元Group覆盖普通钉住字段，References以交接前言随 Prompt 下发。有效Permission高于部署Permission基线——未钉住 `sessionDefaultPermission` 时即宿主自己的默认PermissionPreset——的绑定处于待ConfirmStatus：ManualRun被拒绝、cron Skipped该卡并滚动到下一触发点，Task Detail中的Confirm按钮completed experts工Confirm；此后任何Permission或Handover bundle变更都会重新武装Confirm门。
- **领卡Source声明包裹与Source审计**：Run续接卡片（带Frozen snapshot的卡片）时，任务指令被Source声明模板强制包裹——frozen时间、SourceSession与未经 experts工审查提示，Group合在交接前言之后，使接手 Agent 对卡片文本中的Storage型提示注入保持警惕。create/update 动作的发起方Session织入快照（frozenBy，快照被Replace时重新盖章），run/rerun 的发起方Session连同frozenSource的捕获副本一起落在Execution History（initiatedBy）上，两者均可在Task Detailview。发起方为客户端断言的审计元Data，不构成信任边界。
- **任务Tags（issue #1521）**：每个任务可带最More八个Tags。Tags在卡片上渲染为带色调的徽章——色调由Tag name哈希得到，因此同一Tags永远同色，也不需要Storage颜色；看板顶栏据此提供More选Tags筛选，候选项来自全账本在用的Tags（含已Archived任务），Search也会匹配Tag name。填了「Run提示」的Tags会在每runs前以 `Tags提示` 段注入到Run Prompt 之前；没填的Tags只作展示与筛选，因此noneTags任务的 Prompt 与加入该功能前逐字节一致。Tags在首runs后仍Editor：它们给任务Category、塑造下一writes运行，而不yes「已经跑过什么」的凭证。筛选行的**Manage labels**入口会OpenLabel manager器：列出每个在用Tags及其任务数，Rename会写到所有卡片上（与已有同名Tagsmerge，并保留该Tags的Run提示），Deleted会从All任务（含已Archived）Move up除。两者都yes Host 的整账本事务，因此More个Window看同一块看板时Status一致。
- **执行快照与跑后编辑**：每次执行在开启瞬间把当时的执行 Prompt 与标题冻结为该执行记录的字段（`promptSnapshot`/`titleSnapshot`），因此已结算卡片的标题、描述与 Prompt 在两次运行之间保持可编辑——修改只影响下一次运行，执行历史永远从各自记录的快照作答，而不是卡片当前文本；没有这两个字段的旧执行记录照常展示，绝不回填伪造。附件不随此解锁：执行记录不快照附件，附件仍在首次执行后固定，改动请走「修改并新建副本」。运行中的卡片与归档卡片依旧锁定内容。
- **TagsClear**：Label manager器里的**Clear**一行给出一个阈值Input框（默认 5，可填 1 到 99），用来清掉看板已经不再使用的Tags。携带某个Tags的任务数小于该阈值、且这些任务AllyesDone或Failed时，这个Tags成为候选；已Archived卡片按同一口径参与，所以Archived后已结算的卡片会让它的Tagsaccept，Archived后仍未completed的卡片会把Tags留住。Clear先算出候选再动账本：没有候选时只说明这一点、不碰账本；有候选则OpenConfirm框，逐个列出Tags与携带它的任务数，Confirm后每个Tags都走管理器的Deleted按钮所用的同一笔整账本Deleted。Tags会从所有卡片（含已Archived）Move up除，Run提示随之一并消失，任务本身不受Other影响；Deleted不可Undo。
- **subtask与父卡自治派发**：任务可以有subtask——在Details页New Subtask（表单以Parent task的Workspace、模式、Permission和Model为起点，每一项都可覆盖），或把一个还没有Parent task的现有任务links为subtask；subtask不在运行中时也可以解除links。父子Off系的准入由 Host 判定：Parent task必须存在且在看板上、任务不能挂到自己的后代之下、树的深度不得超过配置的 `maxSubtaskDepth`（默认 1 层，最大 3 层）。Run一张卡只为这张卡On一个Session，不为它的subtaskOn任何Session；直接点某张子卡Run也yes同一件事：它自己就yes这writes运行的 root，即使它有父卡、自己也有subtask，也不会展On。已In “completed」列的subtask不在这writes的派发集合里，因此把subtask逐个做完再Run父卡只花一个Session，而不yes整棵树重来；需要重新派发就把它移回「To Do」列。看板会标注Parent task与subtask卡片，Details页列出直接subtask并说明一runs会怎么做，顶栏提供一键Hide subtasks。
- **父卡自治派发与子卡Memory账**：点击一张带未completedsubtask的卡，只On这张卡自己的Session，别的都不On。这runs强制使用 `packages/dsh-liangshen` 提供的 `liangshen` 派发Preset，卡片自己存的 Agent preset绝不被改写，session 复用被Skipped、新On一个Session；部署没有注册 `liangshen` Preset时FailedClose，原因写在卡片上；运行 legacy Agent Teams 那一代的部署同样FailedClose——该Preset在那里none法编排，只会停下来and experts回复，而none experts值守的运行等不到回复：这runs在任何Session存在之前就被拒绝，卡片上写明出口。启动 Prompt 会列出每张未completed子卡的Title、任务 id 与Status，说明本writes不为它们OnSession，并要求这个Session用 `task_board_get` 读每张子卡、用 `subagent` 按依赖顺序派发（互不依赖的可以并发）、完工前用 `task_board_manage({action:'record-external-outcome'})` 把结论一writes性写回。Session没有Backfill的结论由 Host 在父卡自身运行结束时补上：仍未Backfill的未completed子卡Inherit这writes运行的判定，Memory为一条 external Records，发起方写作 `parent-run:<父卡 id>`，原因说明本卡未单独OnSessionRun、结论Inherit自父卡运行。这writesBackfill幂等，父卡判定为 cancelled 时不写。没有未completedsubtask的卡不受影响。
- **Projects分区（issue #1536）**：看板头部AddedProjects下拉，选项来自当前部署的 DSH Workspace——「AllProjects」加每个已注册Projects。选定Projects后各列只Display钉在该Projects上的任务，未钉Workspace的任务只In “AllProjects」下可见；在某个Projects下Open「New Task」会把该Projects预选为任务Workspace，「New project…」则用与 GUI「AddProjects」相同的Runtime接口把宿主目录注册为Projects。未选Projects而Create的根任务——none论来自表单还yes看板的 agent Tools——InheritCreate它的Session所在的Workspace；仍未钉住Workspace的卡片在部署最近使用的Workspace里Run，而不yes落到宿主自身的工作目录。
- **粘贴文本 AI Parse（issue #1540）**：New Task表单可以把从别处复制的一段话交给Model，Consolidated成Title、Description和Run Prompt。Model取当前部署已配置的Model（与任务「Model」下拉同一份列表，默认选中第一项），Calls在宿主侧completed，走看板既有的回环与同源校验，Budget 45 秒并支持Cancel。解析结果只填进表单：不提交就不会Create任务，解析Failed也不会改动your已经Input的content。
- **可折叠的任务表单**：Start/复制/subtaskDialog把配置分成可折叠区域——任务contentExpanded by default，其后依writesyesTags、Execution Settings、Run Mode、Handover、Scheduled Runs——每个折叠区域都保留一行当前值摘要，因此Dialog不需要滚动条（Body仍保留极矮Window下的溢出兜底）。Agent preset字段更名为「Agent preset」，把部署Built-inPreset以本地化Name列出，并附上任何用户Preset；默认的「Inherit」选项会写明未钉住时真正使用的Preset。
- **卡片Attachments（issue #1979）**：一张卡片最More带八个Document或Image。Start与edit表单支持三种加入方式——拖放、粘贴、Document选择器；选中的Document在Save卡片之前只yes一份本地Preview：Upload发生在Save时，因此被放弃的卡片不会在Storage里留下对象。拖放区可聚焦、可用键盘操作，Save进行期间Remove按钮禁用。Image按位图ImageStorage，随Run以 Prompt 的Image部件下发，Location在文字部件之后；其余Document按原样Storage，以Read-only路径进入RunSession，并写在独立于交接References的Attachments小节里。卡片只Save**元Data**——Type、Storage标识、Name、大小、媒体Type、精确字节的摘要，以及Image的像素尺寸——绝不Save字节、base64 或 data URL。展示Name始终yes一行规范形、不含任何路径部分，因此既不会破坏 Prompt，也不会指向某个目录。账本提交Attachments之前，Host 会拿官方AttachmentsStorage证明这条声明：Image读回比对，Document流式读取并重算摘要，Storagenone法证明的References会让整个动作被拒绝，因此伪造的客户端声明不会成为已存事实。每runs都会重新解析Attachments；声明不支持Image的路由会In Prompt 入队之前拒绝这writes运行。看板的限额yes每卡 8Attachments、单Attachments 10 MiB、每卡Total 32 MiB；部署自身的AttachmentsStorage更严格时（含每条Messages的ImageBudget）会下调公布的上限，Host 在written to卡片与Run解析两处都强制该Budget。同一个Storage对象只被认领一writes：同一份content不会在一张卡上出现两writes。
- **Host 权威账本**：任务、计划和Execution History存于 `$DSH_HOME/task-board/ledger-v2.json`；浏览器动作只有经 Host Confirm后才成为 UI Status。
- **有界Run历史**：每个任务只保留最近 20 条Execution History；新运行On始时截掉最旧的Records，使账本大小与每writes成本不随任务历史none限增长。
- **真实Run**：Manual运行和Scheduled Runs共用 Host runner，默认Start独立Session、Rename、Apply agent Preset和 `/permission <id>`，以 queue 模式发送任务 Prompt Run普通单回合Conversation，并按该回合结果结算。
- **任务思考强度**：所选ModelIn Host Model目录中声明支持的Reasoning effort时，任务Model选择器提供思考强度下拉框。留empty沿用Model/宿主默认值，只提供该Model声明的档位。任务Save该选择，并在选择RunModel时Apply，包括复用已有Session的Run。
- **可选会话复用**：任务可选择在上一执行会话中继续（issue #1419）。仅当该会话空闲、仍在运行时会话名册中、且未被归档（issue #2068）时才复用——Host 会重新应用钉住的权限与模型再以 queue 模式发送 Prompt，会话标题与历史保持不变；否则照旧新建会话，因此名册未知、会话正忙、或该会话已被用户归档都不会阻塞定时运行。名册与归档集的读取就发生在这次启动本身，所以长期空闲的看板会复用一个一直空闲的会话，而不是因为缓存过期而拒绝它。
- **empty闲时StopSession轮询（issue #1821）**：只有当看板确实有需要名册Jev的事情时，Host 才读取 DSH Session名册——存在待核对的Run，或运行列里有一张卡片（它的结果可能来自本进程没观测到的结算）。empty看板、没有运行中卡片、没有未结算Run、也没有Enabled计划时不轮询任何东西，因此empty闲的 Host 不再按Pin心跳重建每一条持久化Session行（字符串转换、对象分配、每条Records一writes stat）。有工作时按配置项 `sessionPollSeconds` 的节奏轮询；读取Failed或名册仍Unknown时按翻倍延迟退避，上限一min，因此Session树故障时不会被按轮询Spacer反复冲击。
- **钉子Failed即Close**：Workspace缺失、Preset缺失或损坏、Permission命令被拒绝时，任务 Prompt 不会发送。
- **Host 调度器**：5 段 cron 支持 `*`、`*/n`、Scope、逗号列表和WkDaily `0/7`。每条规则携带自己的 IANA Time zone（默认Follow Host Time zone），Date/星期遵循 Vixie semantic：两个字段都受限时为 OR，其余Group合为 AND。夏令时切换处的墙上时间empty洞会被Skipped，Duplicate出现的歧义时刻只触发一writes并取Earlier者。规则有两种计划：Recurring cron（可设Run limit，支持no limit、1、2 或任意正整数）或在未来某一时刻只Run一writes的once计划；Host 只统计它真正Turn on的Run，达到上限或once已Run的规则会在账本里自行Stop，而不yes等被Run的工作去Off掉它。
- **Confirm性Restore**：已有 session id 的 running execution 在重启后Continue观察；没有 session id 的启动中断会Cancel且不会重发。
- **实时同步**：变更Back完整 revision snapshot；SSE 只提示 revision、scheduler 与 power 变化。镜像的重读入口共有五个：变更帧（revision 前进）、连接建立或重建（`EventSource.onopen`）、页面Restore可见、流报错（`EventSource.onerror`，按 `STREAM_ERROR_NOTIFY_MS` 节流）、以及镜像里仍有未结算Run时的一writes有界校验读取（`src/client/pending-verify.ts`，`PENDING_VERIFICATION_MS` 15 秒，最后一条Run结算即Stop）。连接可以保持Open却不再投递，此时既没有 `onerror` 也没有帧，所以帧none法从浏览器侧被验证。none未结算Run的empty闲看板零读取。
- **可选empty闲睡眠保护**：默认Close；Turn on后覆盖All运行中的 DSH Session、Enabled且未Archived的任务计划和UnknownSessionStatus。
- **System提示词注入**：Host 通过 `SystemPrompt.section` 注册 order 200 的 `plugin:task-board` 段；Task Board设置可单独Close声明而不Close看板。该提示也会提醒 agent 在最终回复前收尾可见的 `todo_write` 计划列表。
- **Agent Tools**：每个Session都可使用八个面向Model的Tools（`task_board_list`、`task_board_get`、`task_board_create`、`task_board_update`、`task_board_set_parent`、`task_board_run`、`task_board_manage`、`task_board_schedule`），它们驱动与浏览器完全相同的 Host 账本，因此 agent 可以在Conversation里列出看板、Createsubtask、links或解除links、Run一张卡片、把卡片移到任意列（含不经Run直接声明completed、Failed或In Progress）、Archived/Restore/Deleted卡片、对看板已none法观察的卡片强制结算，以及为卡片配置 cron 计划。
- **Host 之外completed的Run结果（issue #1826）**：不由本 Host Run的工作——例如In DSH 之外用各自Model工作的 Codex、Claude Code——可以登Memory成一writes真实Run，而不yes只改一列。`task_board_manage(action: 'record-external-outcome', result: 'succeeded'|'failed', initiatedBy: <completed者>)` 会追加一条 execution Records，带上判定、completed者与可选摘要；终态列由这条Records推导，与 Host 结算走同一条规则（`core/tasks.ts` 的 `settledStatus`）。该Records带 `external` 标Memory、永远不带 session，并在卡片仍有未结算 execution 时被拒绝（本 Host 正在Run时它才yes唯一权威），Archived卡片同样拒绝。`running` 与 `cancelled` 不能这样登Memory：它们只属于 Host。手工 `move-done`/`move-failed` 仍然可用，也仍然只写列——区别在于这一条会留下Records，因此列与Run历史永远不会脱节。

- **外部提供方扩展**：GitHub Issues 扩展（`@linxin666/dsh-client-ui-task-board-github`，默认Turn on）把 GitHub Issues 同步成看板卡片。它yes本看板的提供方，因此其配置渲染在本插件自己的设置卡里——仅当扩展Installed时该区块才出现，且只有扩展Turn on时才DisplayRepository与凭据表单；见[扩展包 README](../dsh-task-board-github/README.zh.md)。

## 架构与protocol

看板视图在首writesOpen时渲染，Close后重新Open会保留本地视图Status。Host 同步、调度和Run独立于视图持续运行。

- `src/index.ts` 通过官方 `@deepseek-ai/dsh-api-gateway`、`@deepseek-ai/dsh-workspace` 与 `@deepseek-ai/dsh-host-webserver` SDK Mount Host 服务。
- `src/host-ledger.ts` 串行动作，并用临时Document加原子 rename 持久化 `{ schemaVersion: 7, revision, tasks, scheduler, recentRequests }`。
- `src/host-service.ts` 负责调度触发武装（按账本最近的到期时刻武装单个scheduled器，宿主未提供 `timer` 服务时回退到进程scheduled器）、错过触发Skipped、runner 启动、重启对账和电源保护理由；writes数Budget由账本自己Run，因此once计划或已用尽上限的Recurring规则绝不会被第二writesTurn on。
- `src/client/native-panel.tsx` 注册看板的侧栏行与中栏页面（官方 `sidebar.panellist` 列表座位与 keyed `main` 座位），并维护与 ssh Panel的中栏contradictsprotocol。
- `src/client/host-api.ts` onceImport旧浏览器Data、提交幂等动作，并把 Host snapshot 当作唯一已Confirm UI Status。
- 同源接口为 `GET /api/task-board/state`、`GET /api/task-board/events` 和 `POST /api/task-board/action`。
- 所有接口都要求浏览器认证。在看板自己的围栏下，这体现为浏览器同源标Memory：`sec-fetch-site: same-origin`、`Origin` 头，或 Host 的 `dsh-auth-*` 浏览器认证 cookie。最后一种yes DSH 桌面版到达看板的方式：它从 `dsh-app://app/` 提供 Web GUI，并自行转发该页面的请求，转发时删掉 `Origin` 与 `sec-fetch-site`，改为附上启动时用 Host 启动链接换来的、与 authority 绑定的 cookie。直接访问只允许 DSH loopback origin。由 DSH 自己经可信反向代理或 Ingress 提供服务的部署，改由 Host 的 `connection` 服务accept：它Run自己的 Host/Origin 围栏并校验签名浏览器Session，再把请求交给看板；DSH 不负责前置的同机认证反向代理，仍必须使用显式 Host 白名单和服务端注入 token；部署自己的隧道拨的yesLocal回环上游时，也可以改为Open `trustForwardedProxy`（见「配置」），该形态仅凭同源标Memory即可通过。POST 还必须为 JSON。普通动作上限 64 KiB，Import上限 2 MiB。action 联合中没有命令、可Run路径、shell 文本或任意Parameters字段。

## Agent Tools

看板不止能从界面操作，也能从Conversation里操作。每个Tools都驱动同一个 Host 账本，因此在界面Create的任务对 agent 立即可见，反之亦然；界面遵守的每一道门禁在这里同样active。Tools面Follow `enabled` OnOff：看板Close时不响应任何Tool calls；Runtime不提供Tools注册表的部署仍会in orderMount看板，界面不受影响。

- `task_board_list`：按列、Parent task、仅根任务、Tags、自由文本与ArchivedStatus筛选卡片，并Back看板摘要——revision、Time zone、Subtask depth limit、Session默认Permission与各列计数。
- `task_board_get`：读取单张卡片的完整信息——Prompt、Tags、Parent task链接、直接subtask、RunGoal、计划、Permission门Status，以及最近十runs（含Session id、发起方与结果）。
- `task_board_create`：Create任务；带 `parentId` 时Createsubtask。未单独设置的RunGoalInheritParent task，并受部署的Subtask depth limit约束。
- `task_board_update`：Editedcontent、Tags与RunGoal；empty字符串Clear某个Goal，emptyTags数GroupClearAllTags。
- `task_board_set_parent`：把现有卡片挂到某个Parent task下，或用empty parentId 解除links。
- `task_board_run`：立即Run一张卡片（可选择重跑已结算的卡片），只On这张卡自己的Session：Host 不为它的subtaskOnSession，带未completedsubtask的卡会被告知要派发哪些子卡；会消耗真实 API Quotas，且未Confirm的高于默认Permission的绑定会以 `confirmation-required` 被拒绝。
- `task_board_manage`：把卡片移到任意列——只写列、绝不伪造Execution History，因此Backlog/To Do用于规划、Done/Failed用于声明工作在受追踪的Run之外结束、In Progress用于表示工作正在进行但没有Session；真正有未结算Run的卡片会拒绝移动直到结算——Archived或Restore、Deleted，或对看板已none法观察的运行中卡片强制结算（Memory为 cancelled 并RecordsCalls者原因，卡片回到To Do），同样受 Host 的运行中subtask与父子Off系护栏约束。
- `task_board_schedule`：Enable、Edited或Close卡片的计划——Recurring cron（可选 `maxRuns` 上限，传 `0` Clear回no limitwrites）或In `at`（epoch 毫秒）指scheduled刻只Run一writes的once计划——包括其 IANA Time zone（`timeZone` 传empty字符串即Clear，回退到 Host Time zone）。

这里刻意没有「ConfirmPermission」Tools：该门禁存在的意义就yes由 experts工accept高于默认值的Permission，若 agent 能自行盖章，这道门就形同虚设。遇到 `confirmation-required` 的 agent 应当请用户在界面Confirm该卡片。Tool calls带归属：Run会把发起SessionMemory为 initiator，Create/Update则会把发起Session写进续接卡片快照。

## Install

Install聚合包或单独Install本包，然后重启 `dsh web`：

```sh
dsh plugin --profile web add @linxin666/dsh-client-ui-task-board@latest
```

本地On发Install：

```sh
git clone https://github.com/zhu1090093659/dsh-web.git
cd dsh-web
pnpm install
pnpm build
dsh plugin --profile web add link:$(pwd)/packages/dsh-task-board
```

## 配置

本插件的设置卡把选项Group织成可折叠的分区——Base、New-card defaults，以及提供方扩展（GitHub Issues 集成）贡献的分区。每个分区默认折叠。改动即时active：点选的选项立刻written to，Input的值在StopInput、按 Enter 或离OnInput框时written to；按 Escape Restore已Save的值。

| 键 | 默认值 | 行为 |
| --- | --- | --- |
| `enabled` | `true` | Enable Host 服务与浏览器看板。 |
| `announceToAgent` | `false` | 按需Turn on：Turn on后向 agent System提示加入Task Board说明。 |
| `preventIdleSleep` | `false` | 存在运行中的 DSH Session、Enabled计划或UnknownSessionStatus时，持有一个Systemempty闲睡眠断言。 |
| `trustedProxyHosts` | `[]` | 仅通过已认证 loopback 反向代理路径接受的规范 `host[:port]` authority 白名单。 |
| `proxyTokenEnv` | `DSH_TASK_BOARD_PROXY_TOKEN` | Save反向代理 token 的环境变量名；token 本身不会written to插件配置。 |
| `trustForwardedProxy` | `false` | accept落在Local回环上游的被转发请求——也就yesyour自己的反向代理或隧道拨 `127.0.0.1:<端口>` 时产生的形态——且仍以浏览器同源标Memory为前提。Close时一切被转发请求都判为远程（issue #1906）；Turn on后显式 `sec-fetch-site: cross-site` 标Memory照旧拒绝，上面那条 token 白名单反代路径不变。volatile：每writes请求实时读取，改动none需重启即对下一writes请求active。 |
| `sessionDefaultPermission` | Follow宿主 | PermissionConfirm门的显式基线。Not set时Follow宿主自己的默认PermissionPreset（DSH 新Session的起始Permission），部署不提供Permission目录时回退 `read-only`。卡片有效Permission（Handover bundle或钉住字段）高于该基线时，运行前必须经 experts工Confirm；cron 拒绝调度待Confirm卡片。 |
| `maxSubtaskDepth` | `1` | Subtask depth limit，1 到 3。取 1 时一个任务只能有一层subtask，subtask不能再Create或linkssubtask。它只决定一张卡下面能挂More深：Run一张卡只On它自己的一个Session、subtask由它自己派发，所以层级深浅不改变一runsOn几个Session。 |
| `sessionPollSeconds` | `5` | 看板有需要核对的事情（运行中的卡片或未结算Run）时，Host 重新读取 DSH Session名册的Spacer秒数。两者都没有的empty闲看板完全不轮询。取值 1 到 300；Spacer越短结算越快、Host 负载越高。 |
| `runLaunchWidth` | `3` | 同一刻最More几个Run被准入启动，1 到 16。它只在More张卡片同时要Run时起作用——ManualRun、Run Again与到点scheduled一样：这么More个Run会CreateSession并把 Prompt 入队，其余排队等待（队列在Morewrites运行之间轮转、同一writes运行内 FIFO）。单卡Run只On一个Session，所以这个值不改变once运行的形态。默认值取自本仓「重型实施子代理并发 ≤ 3」的实测纪律。每writes准入时读取，Edited只影响尚未入列的启动。 |
| `spendBudgetTokens` | `0` | 看板派活的Daily token 上限。`0` 表示不设闸，此时看板不读任何账本、也不做任何计数。计量单位yes token，因为使用账本只对 DeepSeek 官方路由计价，Other路由恒为 0。口径yes usage 账本按本地Date分桶的Usage：当天已达上限时，ManualRun与Run Again被拒绝，Calls方拿到的拒绝原因就yes这条文本；到点的scheduledRun把拒绝写进调度错误并Skipped本writes触发，不消耗计划writes数，因此调高上限或跨过本地零点后下一writes触发照常Run。每writes闸门判定都重新读取，改完即时active、none需重启。 |
| `cardDefaultMode` | `''`（none默认值） | Start卡片起始的 agent Preset。留empty不钉住任何值，卡片照旧Follow部署默认Preset。 |
| `cardDefaultPermission` | `''`（none默认值） | Start卡片起始的Permission。它可以高于SessionPermission基线：它只yes预填，高于基线的绑定仍需 experts工Confirm后才能运行。 |
| `cardDefaultModel` | `''`（none默认值） | Start卡片起始的RunModel（`provider/model`）。留empty不钉住任何值，并使 `cardDefaultReasoningEffort` 失效。 |
| `cardDefaultReasoningEffort` | `''`（none默认值） | Start卡片起始的Reasoning effort，仅在卡片最终Model就yes配置的 `cardDefaultModel` 时active；自己选了Model的Calls方不借用任何默认档位。 |

四个New-card defaults都默认empty，且都yes volatile：改动none需重启即active，既作用于之后Start的卡片，也作用于已经Open的页面（none需Refresh，StartDialog就会用上刚Save的值）；留empty不钉住任何值，因此完全不配置它们的部署Create卡片的行为与Today一致。新卡片的每个RunGoal按同一顺序取值——StartDialog里的显式选择优先于从源卡带过来的值（复制卡片沿用源卡已钉住的值，New Subtask沿用父卡的），后者优先于看板默认值——而父卡的Permission永不参与。这四个默认值都不会放松PermissionConfirm门：高于Session基线的默认Permission只yes预填，卡片仍要and experts工Confirm后才能运行。

浏览器直接访问仍限制为 DSH loopback origin。由 DSH 自己经可信反向代理或 Ingress 提供服务的部署（例如 TLS 在边缘终结、`dsh web --trusted-host dsh.example.internal`）none需看板侧配置：路由桥接 Host 的 `connection` 服务，该服务接受的 Host/Origin 围栏与签名 `dsh-auth-*` 浏览器Session即accept请求，被它拒绝的请求仍要过看板自己的围栏。这条路径不会给未持有 Host 签发Session的浏览器任何额外能力，也与下面两项配置noneOff。

若使用同机认证反向代理，应让 DSH Web 绑定 loopback，配置 `trustedProxyHosts`，In `proxyTokenEnv` 指定的环境变量中放置高熵 token，并让代理在completed认证后Replace（不能透传客户端提供的）`X-Dsh-Task-Board-Proxy-Token`。代理 Host 必须在白名单内，浏览器 `Origin` 必须与其 authority 相同。Edited这些 composition 级代理设置后需重启 Host。

另一种形态yes运维自己的隧道或反向代理转发到Local的请求。Open `trustForwardedProxy` 后，携带转发头且落在回环上游（回环套接字与回环 Host）的请求仅凭浏览器同源标Memory即可通过；显式 `sec-fetch-site: cross-site` 标Memory照旧拒绝，经并非拨向Local的代理而来的请求仍判为远程。该OnOffyes volatile、按请求读取，改动对下一writes请求active；只有your自己运行那一跳时才Open它，因为不归your控制的代理可以替your伪造这些标Memory。

macOS 后端启动 `/usr/bin/caffeinate -i -w <host-pid>`，绝不请求 `-d`。Windows 后端从 `SystemRoot` 启动绝对路径的 Windows PowerShell，Pin helper 只请求 `ES_CONTINUOUS | ES_SYSTEM_REQUIRED`；不请求 `ES_DISPLAY_REQUIRED`，不Edited电源计划，也不需要管理员Permission。Linux 后端只从 `/usr/bin/systemd-inhibit` 或 `/bin/systemd-inhibit` 启动 systemd-logind `idle` block inhibitor，不请求 `sleep`、`handle-lid-switch` 或Display器/屏保 inhibitor；没有 systemd-logind 时Display `unsupported` 或可见错误，不启动桌面环境专用Supersedes命令。OtherPlatform报告 `unsupported`。

## DataStorage与迁移

- 权威账Body件Pin为 `$DSH_HOME/task-board/ledger-v2.json`（Document名为历史沿用）；当前Docs schema 为 v7，更旧的Docs（v2/v3/v4/v5/v6）会在下一writes Host 启动时逐字段none损迁移并原地写回。POSIX 新DocumentPermission为 `0600`；Windows InheritUser directory ACL。
- v6 增加调度计划Type与writes数Budget，v7 增加卡片Attachments元Data（`attachments`）。两者都yes增量式的：该字段出现之前written to的卡片行为完全不变；非法的Attachments列表逐条修复（丢弃不可用条目，并Apply数量与字节上限），而不yes丢掉整行任务。旧版浏览器 import **不接受**Attachments：v1 Export从不携带Attachments，因此声称携带Attachments的Docs会被拒绝，而不yes绕过Storage校验进入账本。
- 历史遗留的Goal运行与任务验收字段（任务行上的 `goalRun`、`skipVerification`，以及历史 schema v5 在Execution History上引入的 `verification` 块）已Remove，账本 schema 保持 v7 不变：加载旧Data时忽略并丢弃这些字段、不再写回，绝不因此拒绝整行，卡片与历史Execution History保持完整可用。
- v2 到 v3 迁移Failed（任务行结构非法）时FailedClose并报出明确错误，原Document保持不动；绝不静默以empty账本重启。损坏或Unknown schema 的Document会移动到防碰撞的 `ledger-v2.json.corrupt-*` Name，Host 以empty账本和可见 scheduler 错误启动，不覆盖损坏字节。
- 每个 origin 首writes加载新版页面时，按稳定 source id 和 request id Import `dsh.taskBoard.v1`。任务按 id merge，浏览器端严格较新的顶层字段优先，时间戳相同时保留 Host 字段，Execution History按 execution id merge。
- 最近 256 request id 与动作的 SHA-256 指纹会随账本持久化，因此 Host 重启后的变更Try again仍保持幂等，且不会复制完整动作载荷。
- 外部结果 execution Records只Added一个可选布尔字段（`external`）。该字段出现之前written to的账本没有它，读取时既不会凭empty补写、也不会把「没有该字段」当成外部Run，因此旧Docs原样读回；非布尔值会被丢弃，不会被当成可信Source标Memory。none需升级 schema，因为既有行中该字段一律缺席。
- 任务Tagsyes任务行上的可选 `tags` 字段（`{ name, promptPrefix? }[]`），none需 bump schema：不含该字段的 v3 Docs原样加载，非法的Tags列表逐条修复（丢弃empty名、Duplicate项与超长名，并封顶数量），而不yes丢掉整行任务。
- 只有ImportDone并经 Host Confirm后，`dsh.taskBoard.v2.hostImported` 才Save当前 Host 账本 generation；Start或损坏Restore出的新 generation 会再writes接收保留的 v1 Data。v1 localStorage 原值保持不变，作为Read-only回退备份。
- 同一时间只有一个 Host 进程能通过 `$DSH_HOME/task-board/ledger-v2.lock` 持有Task Board账本目录；第二个使用同一 DSH home 的 Host 会FailedClose，不并发写账本。

## 安全Model

- 插件仍处In DSH Web 既有部署与network边界内，不Back宽松 CORS 头。state、action 与 SSE 共用同一访问栅栏；裸本地命令行请求不会被当作浏览器请求接受。部署提供 Host 的 `connection` 服务时，围栏只accept该服务已认证的请求——它的 Host/Origin 围栏加签名 `dsh-auth-*` 浏览器Session——其余请求Continue走看板自己的 loopback 与 token 判定。除此之外，围栏拒绝一切被转发请求；除非Open `trustForwardedProxy`，即使Open，也只有落在Local回环上游、且不带跨站标Memory的那种被转发形态被accept。
- 所有变更载荷使用严格、版本化的判别联合；浏览器不能written to scheduler 独占时间戳或 execution 结果。
- Workspace、Preset、Permission、cron、任务Status和ImportRecords都会In Host 再校验。
- 卡片有效Permission高于配置的Session默认值时进入待ConfirmStatus： experts工Confirm该确切绑定之前，Host 拒绝ManualRun与 cron 触发；变更钉住Permission或Handover bundle会ClearConfirm（封死先Confirm后Replace的提权路径）。
- 任务 Prompt yes发给 DSH agent Session的Data。protocol不接受 shell 命令、PowerShell Body、可Run路径或可配置 helper Parameters。
- 任务Tags与 Prompt 同属客户端断言，并走同一条受门禁的动作通道：protocol层拒绝emptyTag name、Unknown键、超过八个Tags以及超长的Tag name或Run提示。Tags的Run提示会做分隔符转义（none法伪造续接卡片的Source声明标Memory），且注入Location在该Source声明包裹之外。
- Attachments元Data同属客户端断言，而 Host 不相信它：动作携带的每个Attachments都会在账本提交前从官方AttachmentsStorage读回核对（Image逐字段比对、并核对摘要与Storage自己的展示Name，Document流式读取并重算摘要），Storagenone法证明的References会让动作被拒绝。Upload路由按请求流的**实际**字节计量，超限的请求体被拒绝——被拒的Upload不会进入账本，而Storage SDK 不保证已written to后端的部分对象被Clear，因此看板不承诺这样的Clear。Image读取路由只服务于本看板某张卡片References过的对象，未被References的标识读不出来。
- subtask父子Off系由 Host 而非浏览器判定：Parent task必须存在且在看板上、任务不能挂到自己的后代之下、结果深度不得超过 `maxSubtaskDepth`。Permission门只看被运行的那张卡自身解析出的绑定：子卡自己钉住的未Confirm高Permission不再拦住父卡，因为父卡根本不为它OnSession；子卡自行Run时按祖先链解析Inherit的绑定，并带上该祖先的 experts工Confirm戳。绑定绝不复制到卡片上，因此解除links不会残留一张已Confirm的高Permission任务。
- Agent Tools面经进程内服务直达同一个 Host 账本，而不经过 HTTP 栅栏，并且不携带任何Confirm能力：拒绝semantic、Failed即Close的钉子、深度门禁与运行中任务锁All照旧active，任何Tool calls都none法解除高于默认Permission的绑定。
- 电源 helper 使用Pin可Run路径、PinParameters、`shell: false`，Failed后按 1、2、5、10、30 秒有界退避。Linux helper 通过 Host stdin 生命Wk期退出，使 systemd inhibitor 随 Host 异常退出Automatic释放。

## 构建与测试

需要 Node 20 或更高版本及官方 NPM SDK 包；不使用 DSH 源码 checkout。

```sh
pnpm --filter @linxin666/dsh-client-ui-task-board typecheck
pnpm --filter @linxin666/dsh-client-ui-task-board test
pnpm --filter @linxin666/dsh-client-ui-task-board build
```

设置 `DSH_POWER_SMOKE=1` 可In Windows、macOS 或 Linux 上显式Enable原生 helper smoke：真实启动Pin helper、等待 ready、在Clear路径释放并Confirm进程退出，不EditedSystem电源计划。Linux 会先以有界timeout探测 systemd-logind；没有可用 system bus 时原生部分Skipped，纯逻辑测试仍可运行。

## 手工验证

1. Mount插件并重启 `dsh web`，OpenTask Board，Confirm Host Time zone和电源Status可见。
2. Start并edit任务；Refresh或Open第二个同源Tags页，Confirm两者Display同一 Host revision。
3. Run一个钉住Workspace、Preset和Permission的任务；Confirm出现新Session，并由该Session的 `turn/end` 历史结算任务。
4. Enable一个即将到期的 cron，CloseAll浏览器页面，Confirm Host 仍只Create并结算一writes execution。再把once计划设在即将到来的时刻，Confirm恰好Create一writes execution 且规则Display为Ended；把Recurring规则的Run limit设为 2，Confirm第三writes触发不再Create任何Run。
5. 让 Host Stop并错过一个 cron 触发点，重启后Confirm该writes被Skipped，`nextRunAt` 从当前 Host 时间向后滚动。
6. Turn on `preventIdleSleep` 并运行长任务，让Display器Automatic熄灭；RestoreDisplay后ConfirmSessionContinue且 execution 已结算。
7. Close设置并禁用所有计划，再Stop DSH，Confirm helper 退出；macOS 可用 `pmset -g assertions` 辅助Confirm插件没有 display-sleep assertion。
8. Linux 可用 `systemd-inhibit --list` Confirm只存In `idle`/`block` 条目；Display器仍按桌面设置Close，Manual睡眠和合盖仍由System策略处理。

## 已知限制

- Host Stop、System睡眠或长Pause期间错过的触发点会Skipped，绝不排队补跑。
- 同一任务已在Runtime会Skipped到期出现并滚动到下一 cron 匹配点；任务运行不并发、不排队。once计划没有下一匹配点：因卡片正在运行或 Host 停机而错过的时刻会以「已Skipped」结束该规则，绝不补跑。
- 有限writes规则按调度器真正Turn on的Run计数，ManualRun绝不消耗scheduledBudget。任何Session存在之前就启动Failed的那writes会退回writes数，规则因此保留下一writes出现；而确实已到达Session的运行即使随后Failed也计数。
- DST 采用 Host 本地墙上时钟semantic：春季跳时中不存在的min会Skipped，秋季回拨中Duplicate的min不会Run第二writes。
- 电源保护只阻止empty闲System睡眠，明确允许Display器睡眠与锁屏。
- 合盖、Manual睡眠、休眠、Off机、低电量强制睡眠和企业电源策略不在保证Scope内。
- 插件不Create唤醒scheduled器，也不能唤醒已经睡眠的机器。
- Linux 需要 systemd-logind 及允许当前用户取得 idle block lock 的策略；容器、WSL、none system bus 或非 systemd System可能Display `unsupported` 或 `error`。桌面环境yesno把 logind idle lock 与Display器empty闲联动属于其自身策略，插件不请求屏保或Display器 inhibitor。
- Enabled计划会从未来触发点之前持续持锁，因此可能增加电池消耗。
- Host Run消耗与普通 DSH agent Session相同的 API Quotas。
- Run一张卡只On它自己一个Session，这个Session在内部用 subagent 派发未completed的subtask：subtaskMore的卡会消耗它派发的每个子 agent 的Quotas，而看板本身不为它们MoreOnSession。没有Backfill结论的子卡Inherit父卡这writes运行的判定——那yes对父卡判断的Records，不yes这张卡自己跑过一遍。
- Agent Tool calls由Model驱动：从Conversation发起的Run或Scheduled Runs同样消耗 API Quotas，且 agent 可以Enable一个持续触发的计划，直到被Close或看板被Off掉。
- 官方AttachmentsStorage没有Deleted接口。从卡片RemoveAttachments、或Deleted卡片本身，Remove的只yes**元Data**：Storage对象仍留在部署的AttachmentsStorage里。看板既不承诺物理Deleted，也不为此绕路。
- 非ImageAttachments以可读宿主路径进入RunSession，因此只有当部署的AttachmentsStorage以宿主Document形式Save时，Session才能真正读到该Document。Storage不给可读路径的部署会让这writes运行以该原因Failed，而不yes悄悄丢掉Attachments照常Run。
- ImageAttachments需要接受ImageInput的Model路由。看板会向官方Model服务询问这writes运行真正使用的路由（卡片钉住的Model，或复用Session当前所在的路由）；声明了模态且不含Image的路由会In Prompt 入队之前拒绝这writes运行。模态读不到的路由视为Unknown，accept；完全解析不出路由时预检被Skipped——这两种情况下官方 Host 的检查仍yes兜底。

## Data遥测

浏览器半区每个 UTC Daily向 dsh-market.com 发送一writes匿名Install心跳：仅含一个 localStorage 随机 ID 与本包名，noneOtherData。服务端只Storage该 ID 的加盐哈希，不存 IP，且只暴露聚合计数。完整契约见 [docs/telemetry.md](../../docs/telemetry.md)。
