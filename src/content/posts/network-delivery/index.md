---
title: "门店网络自动化交付平台：从开店工单到零接触开局"
date: 2026-12-23T14:52:00+08:00
description: "门店网络自动化平台的架构与实施方案，涵盖 IPAM、飞塔和华为 ZTP、配置编排、故障恢复与业务验收。"
summary: "一家新店提交一次工单后，如何自动规划地址、让多厂商设备开局，并验证收银、访客隔离和监控接管？以虚构门店 S017 为例，拆解平台设计、搭建和试点验收。"
category: network-automation
tags: ["ZTP", "IPAM", "SD-WAN", "FortiManager"]
card:
  takeaway: 从开店工单到多厂商自动开局与验收
  cover: { src: /network.svg, alt: 蓝色光线勾勒出的网络设备, width: 740, height: 460 }
---

一家新店提交一次开店工单。总部在设备发货前完成地址预留、配置审核和控制器预置。现场按接线图安装设备，核对序列号并上电。平台分层开通网络，从门店业务网段验证服务，再将设备和线路移交监控。

**交付完成的判据**是每台必需设备与计划一致、关键业务和隔离测试通过、监控已采到新数据、原工单可以追溯到执行记录。任一必检项缺少证据，都保留未完成状态。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/00-lifecycle.svg">
    <img src="images/00-lifecycle.svg" alt="图 00　从总部规划、现场开局到运维接管的九步交付流程" width="1240" height="581" loading="lazy">
  </button>
  <figcaption>图 00　从总部规划、现场开局到运维接管的九步交付流程</figcaption>
</figure>

本文以虚构门店 **S017** 贯穿设计。设备、地址、批次数据及时间表均为规划示例。飞塔与华为章节分别描述可选的实施路径。图为依据厂商资料和平台设计重绘的逻辑图，工作台为设计原型。

## 1. 架构与系统边界

平台以一个站点的一次交付计划为单位，保存三类信息。**计划**记录应当交付什么，**执行记录**说明实际做了什么，**验收证据**证明最终状态。三者共享站点编号、计划版本和任务编号。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/01-architecture.svg">
    <img src="images/01-architecture.svg" alt="图 01　业务系统、交付控制面、厂商控制器与门店设备之间的接口" width="1240" height="728" loading="lazy">
  </button>
  <figcaption>图 01　业务系统、交付控制面、厂商控制器与门店设备之间的接口</figcaption>
</figure>

### 1.1 数据由谁维护

| 对象 | 权威来源 | 平台的处理规则 |
|---|---|---|
| 门店、需求、审批窗口 | ITSM 工单 | 按工单号与修订号接收事件。撤销或过期后停止发起新写入 |
| 设备、SN / ESN、站点归属 | CMDB 与收货记录 | 按资产 ID 关联设备。更换设备时保留历史映射，重新确认归属 |
| VRF、站点前缀、子网 | IPAM | 只向一套权威地址服务提交预留，保存返回 ID 和有效期 |
| 模板、兼容性表、验收规则 | Git 仓库 | 审核后按提交版本生成计划，运行中不跟随分支更新 |
| 安装任务、实时配置 | 厂商控制器 | 记录远端对象 ID 和任务 ID，回读关键字段与安装结果 |
| 任务依赖、执行状态 | 平台 PostgreSQL | 持久化每一步，允许重启后从已确认的状态恢复 |
| 业务结果、监控采样 | 门店探针、Zabbix | 保存源网段、时间、目标、结果与脱敏证据链接 |

### 1.2 推荐技术栈

首版采用**模块化单体 + 独立任务进程**。门户、接口、编排、适配器共用一套领域模型。需要横向扩展时先增加相应队列的 Worker，再按负载和权限边界拆服务。

| 层次 | 建议组件 | 具体职责 |
|---|---|---|
| 门户与现场端 | Vue 3、TypeScript、Vite、Element Plus、ECharts | 站点表单、扫码核验、配置差异、批次进度、验收明细 |
| 接口与校验 | Python、FastAPI、Pydantic、Uvicorn、OpenAPI | 请求校验、计划预览、审批回调、查询接口 |
| 持久化 | PostgreSQL、SQLAlchemy、Alembic、psycopg | 事务、唯一约束、地址排斥约束、版本迁移 |
| 消息中间件 | RabbitMQ、Celery、Celery Beat | 持久化队列、异步执行、周期对账。分离下发、回读和验收队列 |
| 缓存与限流 | Redis，可选 | 热点字典、限流计数。缓存失效后从持久库或权威系统重建 |
| IPAM 与资产 | 现有 IPAM 如 BlueCat，或自建 PostgreSQL 地址服务。CMDB 可对接 NetBox | 统一站点、资产与地址池标识。Python `ipaddress` 计算 CIDR |
| 容量预测 | pandas、LightGBM、scikit-learn、MLflow，可选 | 整理租约样本、分位数回归、回测、模型登记与回退 |
| 配置与版本 | Jinja2、YAML、JSON Schema、Git | 强制变量齐全，按角色和固件选择模板，生成可核对的配置差异 |
| 南向适配 | HTTPX、FortiManager JSON-RPC、NCE-Campus 北向接口 | 超时、任务映射、状态归一化。按需选用 ncclient 或 Netmiko 接入存量设备 |
| 验收与纳管 | dnspython、HTTPX、pytest、Zabbix API | 门店源地址探测、业务断言、监控对象关联和数据新鲜度检查 |
| 身份与机密 | 企业 IdP / Keycloak、OIDC、RBAC、Vault | 登录、按站点授权、服务账户和凭据轮换 |
| 平台可观测性 | OpenTelemetry、Prometheus、Grafana、Loki | 用同一追踪 ID 串联请求、任务、控制器回执和告警 |
| 发布与证据存储 | Docker、GitLab CI、S3 兼容对象存储。按需引入 Kubernetes、Helm | 构建、联调、发布回退、配置快照及验收报告归档 |

**部署位置。** 门户只访问平台 API。Worker 从管理区访问控制器，门店探针从业务网段发起指定测试。数据库和消息队列只向应用开放。一个配置对象指定一个写入方，例如由 FortiManager 维护策略时，通用 SSH 适配器仅用于获准的只读核查，避免两套配置来源互相覆盖。

## 2. 门店标准与基础输入

S017 采用双 WAN 出口，核心承担管理网关或 DHCP 中继，接入交换机为 AP 供电。图中顺序表示依赖关系。现场可同时上电，平台按实际可达性和拓扑分批放行。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/02-site.svg">
    <img src="images/02-site.svg" alt="图 02　S017 的 WAN、核心、接入与终端依赖" width="1240" height="694" loading="lazy">
  </button>
  <figcaption>图 02　S017 的 WAN、核心、接入与终端依赖</figcaption>
</figure>

### 2.1 用三层参数生成一份计划

| 层级 | 内容 | 变更范围 |
|---|---|---|
| 全局基线 | AAA、NTP、日志、管理访问、默认隔离规则 | 同类设备共享，变更须回归多个店型 |
| 门店规格 | 出口冗余、VLAN 角色、AP 接入方式、SD-WAN 策略、必测项 | 按店型、设备系列、版本分组 |
| 现场参数 | 线路类型、设备编号、上联端口、分配前缀、区域 Hub | 仅作用于指定站点。冲突字段进入人工复核 |

以下为平台内部请求示例。设备清单通过引用传入，站点前缀由 IPAM 返回。涉及凭据时，接口只接受密钥引用。

```json
{
  "ticket": "OPEN-017",
  "revision": 3,
  "site_id": "S017",
  "profile": "retail-dual-wan",
  "inventory_ref": "cmdb:S017:r7",
  "vrf_id": 101,
  "wan": ["dhcp", "static"],
  "template_ref": "retail-v1.4.0",
  "peak_by_vlan": {"10": 80, "20": 72, "30": 150, "40": 360, "50": 80, "60": 180}
}
```

API 层将 JSON 中的 VLAN 键转换为整数，拒绝重复或转换后冲突的键。进入规划器前，按站点清单校验业务类型和允许的 VLAN 范围。

**发货前预检**核对设备型号、许可、启动口默认行为、固件兼容性、PoE 预算、接线图和上联端口。按现场可用的引导线路选择开局方式。若首条线路需要静态地址或 PPPoE，先解决设备首次联网，避免出现“必须先拿到业务配置，才能访问下发配置的控制器”的循环依赖。

## 3. IPAM 与 AI 容量预测

### 3.1 模型给出需求量，分配器计算网段

门店清单能确定收银机、摄像头等固定设备数量。访客无线受客流、营业时段和租约时长影响更大。优先在访客网试用容量预测，对管理和固定终端保留工程清单下限。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/03-ipam.svg">
    <img src="images/03-ipam.svg" alt="图 03　S017 的 VLSM 分配和地址余量，色块宽度与地址数成正比" width="1240" height="617" loading="lazy">
  </button>
  <figcaption>图 03　S017 的 VLSM 分配和地址余量，色块宽度与地址数成正比</figcaption>
</figure>

| 步骤 | 实施方法 | 保存的证据 |
|---|---|---|
| 建样本 | 每店每业务网段统计开业后首 30 天的最大同时占用地址数，去重动态租约与静态地址，单独标记地址池耗尽时段 | 统计窗口、数据覆盖率、容量截断标记 |
| 构造特征 | 使用规划时已知的店型、面积、AP 数、POS 数、营业时长、租约时长、同类店历史特征 | 特征快照与采集截止时间 |
| 训练预测 | 用 LightGBM 分位数回归预测同类新店的 P95 峰值，和同店型历史分位数、规则基线比较 | 模型版本、预测量、基线值 |
| 独立回测 | 按开业月份切分，测试集门店不得出现在训练集。统计低估比例、分位数损失与地址闲置率 | 分地区、店型和业务的回测报告 |
| 工程约束 | 取工程下限与向上取整的预测值中较大者，再计入增长余量、网关和其他保留地址 | 最终参数、采用理由、人工覆盖记录 |

模型输出示例为 `{"vlan":40,"peak_p95":360,"model_ref":"guest-q95-v3"}`。这里的 360 为演示输入。模型可使用 [LightGBM 的 quantile 目标与 alpha 参数](https://lightgbm.readthedocs.io/en/latest/Parameters.html) 实现。样本不足、特征缺失或回测劣于基线时，退回已审核的店型规则。若模型已预测规划期末增长，需重新校准增长系数，避免重复预留。

### 3.2 S017 可复算的地址表

示例使用已预留且尚未划分的 `10.64.32.0/21`。对普通 IPv4 多接入子网，**所需可用地址 = ⌈峰值 × 1.25⌉ + 1 个网关地址**。另外计入网络地址和广播地址，向上取最小的 2 的幂。双机物理地址、虚拟网关及其他保留项按实增加。

| 业务 | VLAN | 峰值 | 所需可用地址 | 规划子网 | 子网可用地址 |
|---|---:|---:|---:|---|---:|
| 访客 | 40 | 360 | 451 | `10.64.32.0/23` | 510 |
| 办公 | 30 | 150 | 189 | `10.64.34.0/24` | 254 |
| 视频 | 60 | 180 | 226 | `10.64.35.0/24` | 254 |
| 管理 | 10 | 80 | 101 | `10.64.36.0/25` | 126 |
| 收银 | 20 | 72 | 91 | `10.64.36.128/25` | 126 |
| IoT | 50 | 80 | 101 | `10.64.37.0/25` | 126 |

按块大小降序、同大小按 VLAN 升序分配。六个子网占用 **1,408 / 2,048** 个地址。余下 `10.64.37.128/25` 和 `10.64.38.0/23` 共 **640** 个地址。未划分比例为 **31.25%**，子网内部空闲地址另行统计。

[打开可编辑的子网规划示例](#ipam-playground)，修改 VLAN 40 的峰值，看看它跨过容量临界点后会怎样影响后续网段。

```python
def prefix_for(peak, growth_pct=25, reserved=1):
    if any(type(x) is not int for x in (peak, growth_pct, reserved)):
        raise TypeError("integer quantities required")
    if peak < 1 or growth_pct < 0 or reserved < 1:
        raise ValueError("invalid sizing inputs")
    required = (peak * (100 + growth_pct) + 99) // 100 + reserved + 2
    bits = (required - 1).bit_length()
    if bits > 32:
        raise ValueError("IPv4 capacity exceeded")
    return 32 - bits
```

离线示例使用 Python 标准库 [ipaddress](https://docs.python.org/3/library/ipaddress.html)。此算法适用于空站点块。有存量设备时先减去在用、预留和隔离前缀，再从可容纳需求的对齐空闲块中挑选，保留已有地址。IPv6 和点到点链路使用独立规则。

### 3.3 防止两家门店同时拿到同一地址段

使用外部 IPAM 时，提交带请求标识的预留并保存远端记录 ID。超时先查预留结果。若服务仅支持查询空闲地址，必须统一分配入口并校验写入结果，无法控制并发写入时停止自动分配。

自建地址服务可在 PostgreSQL 对**同一 VRF 内的站点块**加排斥约束。下例为建表片段，完整脚本见文末示例。

```sql
EXCLUDE USING gist (vrf_id WITH =, block inet_ops WITH &&)
  WHERE (state IN ('held','active'))
```

`btree_gist` 提供整数等值比较，网络前缀显式使用内置 `inet_ops`，参见 [PostgreSQL 操作符类说明](https://www.postgresql.org/docs/current/btree-gist.html)。站点块和子网分表，子网需校验父块包含关系及同级冲突。过期预留先核对下发记录和在用状态，再显式释放。已投产地址不得随任务超时回收。

## 4. 飞塔 ZTP 与 FortiManager

**适用条件。** 设备具备匹配的出厂引导能力，采用 FortiCloud / FortiDeploy 发现 FortiManager。预先核实云服务可用性、设备归属、授权、管理器可达性和目标固件。此处以单台 FortiGate 为引导对象，HA 成员加入按对应机型的验证流程另行编排。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/04-fortinet.svg">
    <img src="images/04-fortinet.svg" alt="图 04　FortiGate 从出厂上电到 FortiManager 安装配置的时序" width="1240" height="858" loading="lazy">
  </button>
  <figcaption>图 04　FortiGate 从出厂上电到 FortiManager 安装配置的时序</figcaption>
</figure>

| 阶段 | 平台与现场动作 | 通过条件 |
|---|---|---|
| 预置 | 在目标管理域创建 Model Device，匹配 SN、设备型号和固件，关联 Provisioning Template、Policy Package。完成云端设备与管理器关联 | 模型唯一，目标站点、设备、模板及策略版本一致 |
| 首次联网 | 现场核对设备与门店，按接线图接入支持 DHCP 的出厂 WAN 口 | 获取地址、默认路由、DNS，能够访问引导服务 |
| 发现与注册 | FortiGate 联系 FortiCloud，按登记关系获取 FortiManager 地址并建立安全管理连接 | 管理器身份、设备身份与预登记记录匹配 |
| 自动关联 | FortiManager 将真实设备关联到模型，按预配置执行安装 | 核对配置同步、模板与策略包状态，记录失败对象和任务编号 |
| 业务放行 | 回读 WAN、路由、隧道、SD-WAN 规则和管理回程，发起门店侧测试 | 关键业务通过，管理路径切换后仍可达 |

**关键控制点。** Auto-Link 可以触发安装。存在自动安装能力时，应在启用关联前核验发货与收货信息，或仅预置受限引导配置，收货确认后再安装正式业务策略。SN 可用于匹配资产，单靠它无法证明设备位于正确门店。

管理侧可按 [FortiManager JSON API](https://docs.fortinet.com/document/fortimanager/7.6.0/api-best-practices/500458/introduction) 封装 HTTPS JSON-RPC 请求。云端登记若无可用接口，转为受控批量导入并核对回执。图中“登记”代表业务动作，不假设所有版本都开放同一接口。

**备选路径。** 企业可控 DHCP 环境可评估 Option 240/241。先确认设备处于支持的出厂状态，且目标口默认启用 DHCP Client。对静态 IP、PPPoE 线路，可在仓库预置最小参数，或使用已验证的临时引导链路。切至正式 WAN 并验证管理回程后才撤除临时链路。

设计依据见 [Fortinet 云端发现流程](https://docs.fortinet.com/document/fortigate/7.4.0/sd-wan-sd-branch-architecture-for-mssps/135131/ztp-using-forticloud-and-fortideploy)、[离线模型设备](https://docs.fortinet.com/document/fortimanager/7.6.3/administration-guide/615344/adding-offline-model-devices)及 [ZTP 与低接触开局的前提](https://docs.fortinet.com/document/fortimanager/7.2.12/administration-guide/155479/zero-touch-and-low-touch-provisioning)。各链接来自不同版本，联调以实际设备、管理器和云服务的组合为准。

## 5. 华为 ZTP 与 iMaster NCE-Campus

### 5.1 分支出口与下游设备分两步开局

以 Easy-Branch 的 LAN/WAN 统一开局为例。第一步由 AR 建立到控制器的管理连接，第二步由已上线 AR 向 LAN 设备提供引导信息。图中上游 DHCP 服务与 AR 的 LAN 侧 DHCP 服务属于两段网络。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/05-huawei.svg">
    <img src="images/05-huawei.svg" alt="图 05　华为 AR 通过可控 DHCP 发现控制器，下游交换机与 AP 再注册" width="1240" height="858" loading="lazy">
  </button>
  <figcaption>图 05　华为 AR 通过可控 DHCP 发现控制器，下游交换机与 AP 再注册</figcaption>
</figure>

| AR 开局方式 | 采用条件 | 现场与平台分工 |
|---|---|---|
| DHCP Option | 可控制上游 DHCP，具备正确的引导参数和到控制器的路由 | 总部配置发现参数。设备上电获取控制器地址并注册 |
| 注册查询中心 | 已对接注册查询中心，设备可访问查询服务及控制器，具备该方案所需的联网条件 | 确认设备登记与初始连接。采用蜂窝引导时预先验证 SIM、信号及流量 |
| 邮件 / URL | 现场有人可接入设备并触发激活 | 总部生成受控开局链接，现场核对设备后执行。日志中屏蔽链接和令牌 |
| U 盘 | 适合集中备货或无法依赖自动发现的场景 | 受控导出并在仓库核对 ESN 后导入，跟踪配置版本和发货站点 |

### 5.2 交换机 Option 148 的落地细节

华为云园区交换机 PnP 示例中，上级核心已接入控制器，核心或独立 DHCP 服务器提供引导服务。新交换机经初始 VLAN 获取 IP 与 Option 148，其中包括 NETCONF 使能信息、控制器地址及端口。设备注册认证后接收预配置。

1. **初始网络**　检查出厂接口所属 VLAN、上联放行范围、DHCP 中继与地址池。厂商示例使用 VLAN 1，生产设计应限制引导域的传播范围。
2. **控制器发现**　核对实际 DHCP 应答中的选项、南向地址、端口、DNS 和返回路由。若使用域名，从设备所在管理网络验证解析。
3. **迁移管理 VLAN**　先放行目标 VLAN 并确认新网关及控制器可达，再分批迁移。设备重新上线且配置一致后清理旧引导路径。
4. **无线接入**　确认 AP 工作模式、供电及授权。云管 AP 和经 AC 管理的 Fit AP 采用各自验证过的发现流程，不能直接复用交换机 Option 148 参数。

依据 [华为 Easy-Branch 统一开局](https://info.support.huawei.com/info-finder/encyclopedia/zh/Easy-Branch.html) 和 [华为交换机即插即用流程](https://info.support.huawei.com/info-finder/encyclopedia/zh/%E5%8D%B3%E6%8F%92%E5%8D%B3%E7%94%A8.html)。AR 与交换机示例的 DHCP 选项、编码及接口能力需分别按设备版本确认。

### 5.3 多厂商环境如何衔接

若 S017 使用 FortiGate 出口和华为接入交换机，先让 FortiManager 接管出口，再由核心或独立 DHCP 服务为华为交换机提供适配的引导参数。确认门店管理网到 NCE-Campus 南向地址的双向可达性。两个控制器分别维护各自设备，平台通过同一份站点计划关联执行结果。

| 平台抽象动作 | 飞塔适配器 | 华为适配器 |
|---|---|---|
| `prepare` | 核对管理域、模型设备与策略关联 | 核对租户、站点、设备与开局方式 |
| `observe` | 读取关联及安装状态 | 读取注册及配置下发状态 |
| `verify` | 比对目标策略与运行字段 | 比对角色、管理 VLAN、端口及无线配置 |
| `recover` | 选择已验证的策略版本或最小引导配置 | 按能力恢复预配置或转受控现场步骤 |

以上名称是内部接口约定。每个适配器维护能力表，记录支持的读写动作、对应版本、授权范围和回退方式。缺少可靠写入接口时生成待办，导入回执后继续校验。

## 6. 配置生成、接口与数据模型

### 6.1 冻结批准的配置版本

模板只接收经过类型和业务规则验证的变量。按设备角色选取模板，拒绝重复 VLAN、非法接口名、冲突地址和未定义参数。对控制器已管理的字段，生成控制器变量与差异清单。以下示例渲染内部计划片段，便于跨厂商复用。

```python
from jinja2 import Environment, StrictUndefined

env = Environment(undefined=StrictUndefined, autoescape=False)
template = env.from_string(
    "site={{ site }} role={{ role }} vlan={{ vlan }} cidr={{ cidr }}"
)
preview = template.render(site="S017", role="pos", vlan=20,
                          cidr="10.64.36.128/25")
```

审批对象包含规范化站点参数、资产版本、地址预留、Git 提交、设备范围、配置差异、验证项与恢复方案。生成不可变计划摘要 `plan_digest`，审批绑定该摘要。提交执行前重新比对权威数据和变更窗口。发现设备替换、地址变动或模板更新时生成新版本并重新审批。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/06-data.svg">
    <img src="images/06-data.svg" alt="图 06　站点、计划、作业、设备、步骤和证据之间的一对多关系" width="1240" height="628" loading="lazy">
  </button>
  <figcaption>图 06　站点、计划、作业、设备、步骤和证据之间的一对多关系</figcaption>
</figure>

### 6.2 北向 API 契约

| 平台接口 | 请求要点 | 返回与错误语义 |
|---|---|---|
| `POST /v1/plans` | 工单版本、站点参数、`Idempotency-Key` | 返回计划 ID、差异和校验结果。相同键对应不同请求体时返回 409 |
| `POST /v1/plans/{id}/approve` | 可信审批事件、计划摘要、有效窗口 | 复核审批主体和范围，拒绝旧版本及重复使用的撤销审批 |
| `POST /v1/jobs` | 已批准计划 ID、摘要、批次 | 202 表示已入队，返回 `job_id`，最终结果需查询 |
| `GET /v1/jobs/{id}` | 按站点授权查询 | 返回步骤状态、远端任务、失败原因、允许的下一步及证据 |
| `POST /v1/jobs/{id}/pause` | 批次范围、原因 | 冻结后续写入，继续跟踪已发送请求 |
| `POST /v1/steps/{id}/reconcile` | 操作键、目标版本 | 触发只读对账，确认结果后再决定是否重试 |

**可靠投递。** 接口在同一个数据库事务中写入作业和 Outbox 事件。发布进程收到 RabbitMQ 确认后标记已投递。即使消息重复，消费者也通过唯一操作键 `(job_id, target_id, action, plan_digest)` 和状态条件更新领取步骤。同一设备的配置写入串行执行。跨任务还要核对远端未完成操作。数据库事务不会覆盖外部设备变更。

**长任务。** Worker 提交后保存远端 ID 并释放执行槽位，按计划重新查询。等待上电的设备持久化为 `WAITING_ONLINE`，由事件或周期对账唤醒。任务设计可参考 [Celery 的重试与幂等说明](https://docs.celeryq.dev/en/stable/userguide/tasks.html)。

## 7. 异常恢复与批次控制

### 7.1 从执行记录恢复现场

| S017 的步骤 | 状态 | 下一次动作 |
|---|---|---|
| 预置出口 EDGE-01 | `SUCCEEDED` | 保留控制器对象 ID 和批准的配置版本 |
| 下发 CORE-01 管理配置 | `UNKNOWN` | 按设备和任务 ID 回读，核对目标管理 VLAN |
| 注册 SW-03 | `BLOCKED` | 仅当 CORE-01 回读成功且管理网络可达后解锁 |
| 注册 AP-07 | `BLOCKED` | 等待 SW-03 上联和 PoE 验证通过 |

下图展示 CORE-01 返回超时后的处理分支。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/07-recovery.svg">
    <img src="images/07-recovery.svg" alt="图 07　发生写入超时后，依据远端结果决定继续、等待、重试或人工处理" width="1240" height="618" loading="lazy">
  </button>
  <figcaption>图 07　发生写入超时后，依据远端结果决定继续、等待、重试或人工处理</figcaption>
</figure>

例如控制器已经安装策略，平台在接收回执前重启。恢复进程根据远端任务 ID 或设备、计划版本重新查询。能证明目标已生效时补记成功。若查询不到任务且设备失联，保留 `UNKNOWN`，禁止直接再次安装。

| 异常 | 自动处理 | 恢复条件 |
|---|---|---|
| 到货设备与清单不符 | 暂停该对象的正式配置，保留收货证据 | 核对门店与序列号，修正资产映射并重新审批 |
| 接入交换机离线 | 暂停依赖它的 AP，同一批其他独立支路继续核查 | 上联、管理 VLAN、DHCP 与邻居关系恢复 |
| 下发后管理中断 | 停止同模板扩批，检查带外路径。支持定时回退的设备按已验证机制恢复 | 管理通道、路由和业务重新验收。新设备无历史版本时恢复最小引导配置 |
| 监控成功但工单写入失败 | 保存回填内容与执行键，仅重试工单 | 工单关联的证据摘要与本次作业一致 |
| 多店出现同一错误 | 冻结相关版本，按已生效、未执行、结果未知分类 | 完成影响核对、修复和新一轮首店验证 |

### 7.2 工作台设计

工作台按**批次 → 门店 → 设备 → 步骤**逐级展开。站点负责人能直接看到待处理对象、失败原因和所需动作。下图展示 SW-03 到货序列号异常对 AP-07 的影响。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/08-console.svg">
    <img src="images/08-console.svg" alt="图 08　交付工作台设计原型，显示 12 家模拟门店及单店阻塞原因" width="1240" height="705" loading="lazy">
  </button>
  <figcaption>图 08　交付工作台设计原型，显示 12 家模拟门店及单店阻塞原因</figcaption>
</figure>

**扩批规则示例。** 按店型、硬件、固件和模板版本划组。每组首店完整验收后扩至 3 家，再按控制器容量放大。任一跨站点误配、隔离失效、收银测试失败或共用模板导致失联，立即暂停相关批次。已经发出的请求持续对账。现场单台缺件可单独挂起，并明确其依赖范围。

**容量测算示例。** 12 家店各 40 台设备，每台回读 3 次，10 分钟内完成需平均 `12 × 40 × 3 ÷ 600 = 2.4` 次请求/秒。若按 3 倍突发估计，需验证 7.2 次/秒的短时能力。另算登录、写入、探测和重试流量。以控制器实测限额及响应时间设并发上限，遇到限流信号主动降速。

## 8. 自动验收与运维移交

验收从两个位置取证。管理区读取设备状态与控制器结果，门店侧探针验证真实的 DNS、路由、策略和业务路径。探针按指定 VLAN 和真实接入方式发送测试流量，报告中同时记录源接口与源地址。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/09-validation.svg">
    <img src="images/09-validation.svg" alt="图 09　从收银、访客、切换和监控四条路径收集验收证据" width="1240" height="603" loading="lazy">
  </button>
  <figcaption>图 09　从收银、访客、切换和监控四条路径收集验收证据</figcaption>
</figure>

| 必测域 | 验证项 | 失败判定与证据 |
|---|---|---|
| 资产与拓扑 | 型号、SN、固件、HA、LLDP 邻居、上联、PoE | 资产不符或冗余缺失时记录预期与实测差异 |
| 广域网 | IPsec、BGP、业务前缀、回程、SD-WAN 实际选路 | 对照路由表、会话出口及中心侧回程，逐条核实主备路径 |
| 无线 | SSID、认证、地址分配、漫游与覆盖 | 自动探测验证接入。货架与收银区的射频覆盖和漫游需现场抽测 |
| 收银业务 | POS 网段解析指定域名并连接获准的测试服务 | 校验 TLS、响应码和业务结果。使用沙箱或专用测试接口，屏蔽支付数据 |
| 安全隔离 | 访客可访问允许的服务，无法访问内部测试端点 | 授权源访问同一端点成功，并能关联拒绝日志。单纯超时记为证据不足 |
| 故障切换 | 在批准窗口内单独验证主链路、备链、恢复和回切 | 记录中断时长、路径、新旧会话及业务恢复时间，按批准的业务阈值判定 |
| 监控纳管 | 主机组、模板、代理、线路与关键监控项 | 核对变更后采集时间、支持状态和有效值，缺少数据则移交待处理 |

Zabbix 适配器按资产 ID 与 `hostid` 映射更新对象。使用 [item.get](https://www.zabbix.com/documentation/current/en/manual/api/reference/item/get) 读取关键项的最新值和时间戳。示例规则要求采样晚于本次部署完成时间，且距当前时间不超过两个采集周期加代理延迟预算。不同采样频率独立计算。

**归档实例。** 下方为单项验收记录。原始证据存入受控对象存储，工单只保留脱敏摘要、受权限保护的链接和复测记录。

```json
{
  "site_id": "S017",
  "job_id": "J017-03",
  "check": "pos_sandbox",
  "source_vlan": 20,
  "target_ref": "pos-test-service",
  "observed_at": "2026-10-15T08:41:00+08:00",
  "expected": "TEST_OK",
  "observed": "TEST_OK",
  "result": "PASS",
  "evidence_ref": "J017-03/pos/req-001"
}
```

## 9. 生产部署与安全控制

| 控制点 | 首版实现 | 上线验证 |
|---|---|---|
| 身份与权限 | 企业单点登录。规划、审批、执行、审计权限分开，供应商只能访问授权站点 | 用跨站点请求、撤销权限、过期审批做反向测试 |
| 凭据与引导 | 凭据运行时从 Vault 读取，校验控制器证书，限制引导域可访问的服务 | 抽查日志、导出文件、队列消息和异常堆栈，确认无明文凭据 |
| 写入与回退 | 每步检查计划摘要、目标身份、窗口和设备当前版本。备份已有配置，确认带外或现场恢复方案 | 实验室模拟失联，验证管理路径和业务恢复，记录耗时 |
| 持久化与恢复 | 数据库定期备份并验证恢复，关键消息持久化，Outbox 补投，证据按组织要求留存 | 模拟数据库恢复、队列重启和重复消费，排查丢单及重复操作 |
| 可观测性 | 告警覆盖队列等待、未知状态时长、控制器错误率、回读延迟和未验收门店 | 从一次失败告警能定位到门店、设备、步骤和责任团队 |

平台故障时，已交付门店应能按本地运行配置继续转发。实验室需分别验证交付平台中断、厂商控制器中断及门店 WAN 中断，记录哪些认证、DNS、策略和业务依赖外部服务。高可用建设按约定的恢复时间与允许数据丢失量确定，试点前完成一次恢复演练。

## 10. 十二周实施计划

计划假设已具备测试设备、控制器环境、接口许可和一个可用的试点窗口。外部线路、采购、许可与审批单独跟踪。每阶段按出口条件推进。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/10-roadmap.svg">
    <img src="images/10-roadmap.svg" alt="图 10　十二周实施路线及阶段放行条件" width="1240" height="565" loading="lazy">
  </button>
  <figcaption>图 10　十二周实施路线及阶段放行条件</figcaption>
</figure>

| 周次 | 负责人及交付物 | 阶段验收 |
|---|---|---|
| 01–02 | 网络架构与现场团队梳理一张真实开店单，输出数据字典、店型、接线图、能力清单 | 选定试点店型和例外处理方式，确认接口权限、业务测试端点、人工基线 |
| 03–04 | 平台开发交付站点 API、离线地址规划、配置预览与审批快照 | 相同输入输出一致，重复地址与非法参数被拦截，无设备写入 |
| 05–07 | 网络工程与开发在实验室分别验证飞塔和华为路径，接入队列、任务表和对账 | 模拟错发、超时、重复回调和管理中断，能恢复并保留证据 |
| 08–09 | 现场、业务和运维团队完成一个代表性站点的受控交付 | 收银、隔离、无线和监控验收签署，记录人工干预和耗时 |
| 10–12 | 发布负责人按设备组合扩批，执行限流、暂停和故障演练 | 对比同类门店基线，按验收结果确定下批规模，发布运行手册 |

**首版优先顺序。** 先让一个店型跑通计划、下发、验收、工单回填，再增加店型和设备组合。AI 容量预测先离线回测，进入影子运行后只记录建议与规则差异，满足评估条件后再用于计划草案。

### 10.1 运营指标与统计口径

| 指标 | 计算方式 | 使用方式 |
|---|---|---|
| 单店交付周期 | 实施条件就绪至验收完成的时间，按店型统计 P50、P95 | 同时列出线路等待、现场施工、平台执行时间 |
| 每店工程人时 | 规划、人工配置、现场协助、排障和复测的人时之和 | 单列平台维护成本，避免只统计成功任务 |
| ZTP 首次成功率 | 首次无人工初始化且达到预期配置的设备数 / 计划采用 ZTP 的设备数 | 按型号、固件、引导链路拆分，另报低接触开局占比 |
| 首次验收通过率 | 首轮全部必测项通过的门店数 / 已进入首轮验收的门店数 | 缺测与阻塞单列，不认定成功 |
| 监控有效覆盖率 | 所有必需监控项均有有效新数据的对象数 / 应纳管对象数 | 对照权威资产清单，追踪未纳管和无数据两类问题 |
| 地址容量低估率 | 实际峰值超过预测上界的样本数 / 有可靠观测的样本数 | 与地址闲置率、人工调大比例一起评估模型 |

## 附录　可复现示例

将下方两个 Python 文件下载到同一目录，在该目录执行以下命令。仅需 Python 3 标准库。脚本仅读取示例参数并打印结果，不连接网络或提交预留。

```bash
python3 ipam.py
python3 -m unittest -v
```

- <a href="examples/ipam.py" download>ipam.py</a>　按增长余量计算前缀，生成 S017 的六个网段。
- <a href="examples/test_ipam.py" download>test_ipam.py</a>　检查规划结果、顺序稳定性、空间不足、错误边界、非法输入和前缀临界值。
- <a href="examples/reservation.sql" download>reservation.sql</a>　面向独立实验库的站点块排斥约束示例，需要 `btree_gist`。集成外部 IPAM 时沿用其权威预留机制。

**验证范围。** 示例计算与地址约束可在本地独立验证。控制器注册、配置安装、故障恢复及业务指标需在目标版本和真实链路条件下完成联调。
