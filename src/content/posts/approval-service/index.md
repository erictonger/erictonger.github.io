---
title: "审批服务交互模型与架构"
date: 2026-12-22T00:00:00+08:00
description: "运维平台入网审批服务的异步处理架构、重复事件排查与幂等设计。"
summary: "一次审批通过，为什么会执行两次？从飞书事件订阅到 Celery 消费，拆解运维平台如何在入队前和业务执行前分别去重。"
category: backend-engineering
tags: ["Feishu", "Celery", "RabbitMQ", "Redis", "Idempotency"]
card:
  takeaway: 并发冲突概率降低 90% 以上
  cover: { src: /approval.svg, alt: 审批事件在入队和执行前分别去重, width: 560, height: 230 }
---

## 1. 背景

运维平台面向企业内部员工提供日常入网审批服务，覆盖有线和无线网络的 MAC 地址白名单申请、IP 与 MAC 绑定等场景。

## 2. 痛点

随着申请量增长，高并发场景下暴露出两类问题。

- **审批任务重复执行。** 同一任务因请求冲突被多次处理，浪费系统资源。
- **业务操作重复执行。** 例如在 IP 与 MAC 地址绑定场景中，同一申请被多次消费，导致数据异常和状态冲突。

## 3. 解决方案

- **审批任务去重。** 用 Redis 分布式锁控制并发，限制同一任务的重复处理。
- **业务唯一性检查。** 在执行网络操作前，用 Redis 的 `EXISTS` 检查任务缓存状态，识别已经处理过的申请。

## 4. 收益

- 重复审批与重复业务操作的冲突下降约 90%。
- 月均处理数千次审批事件，审批事件执行成功率稳定在 99% 左右。
- 上线后，高峰期日均重复操作类异常由十余起降到 1 起以内。

> 以上为脱敏后的示意数据，仅用于说明改进幅度，不对应真实生产指标。

> **设计目标**　同一笔审批对应的同一项网络操作，无论收到多少次通知，都应产生与执行一次相同的业务结果。

## 5. 一次审批如何完成

用户在运维平台提交申请，飞书负责审批流转。监听服务收到状态变更后，筛选需要执行的事件，再通过 Celery 将任务交给 RabbitMQ。Worker 消费任务、调用网络系统、保存结果，最后由机器人向申请人反馈进度。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/overview.svg">
    <img src="images/overview.svg" alt="从飞书审批事件到网络操作执行的完整链路" width="1280" height="560" loading="lazy">
  </button>
  <figcaption>从飞书审批事件到网络操作执行的完整链路</figcaption>
</figure>

| 组件 | 在审批流程中的职责 |
| --- | --- |
| 运维平台前端 | 提供统一入口，收集用户的申请信息。 |
| 飞书开放平台 | 管理审批流程，在节点状态变化时推送事件。 |
| 事件监听服务 | 接收并筛选审批事件，触发后台任务。 |
| 后台处理服务 | 处理不同审批应用的业务逻辑。 |
| 网络执行服务 | 执行有线或无线 MAC 加白、IP 绑定与解绑、权限申请等操作，并将结果写入数据库。 |
| 通知机器人 | 用审批实例编号查询审批实例，取得申请人选择的参数并发送通知。 |
| 消息卡片 | 向申请人展示节点进度、流转情况与最终结果。 |

## 6. 重复执行从哪里来

### 6.1 审批节点会产生多条通知

以“或签”节点为例。只要一名审批人通过，其他人的待办就会结束。监听服务可能先后收到一条 `APPROVED` 和多条 `DONE`。对这个节点而言，只有通过事件应触发后续操作。把每条状态变更都转换成任务，就会重复执行。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/approval-states.svg">
    <img src="images/approval-states.svg" alt="或签节点中一名审批人通过后，该任务变为 APPROVED，其余任务变为 DONE，下一节点任务变为 PENDING" width="1200" height="780" loading="lazy">
  </button>
  <figcaption>或签节点通过后，其他审批任务转为 DONE</figcaption>
</figure>

同一条事件也可能被重复推送。项目当时参考的飞书文档给出了约 **7.5 小时**的重试窗口。即便两次回调相隔数小时，服务仍要识别它们是否对应同一次操作。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/event-retries.svg">
    <img src="images/event-retries.svg" alt="审批事件推送要求 3 秒内返回 200，并按 15 秒、5 分钟、1 小时、6 小时间隔最多重试 4 次，窗口约 7.5 小时" width="1200" height="640" loading="lazy">
  </button>
  <figcaption>事件推送周期与重试规则（依据飞书开放平台公开文档重绘）</figcaption>
</figure>

### 6.2 消息入队后仍可能重复投递

Celery 负责创建任务，RabbitMQ 暂存并分发消息，多个 Celery Worker 按各自的处理能力取出任务。队列可以吸收突发流量，避免所有请求同时打到网络系统。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/async-request.png">
    <picture>
      <source type="image/webp" srcset="images/async-request.png.720.webp 720w, images/async-request.png.1440.webp 1440w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/async-request.png" alt="服务端先投递消息，消费者再异步处理" width="1992" height="368" loading="lazy">
    </picture>
  </button>
  <figcaption>服务端先投递消息，消费者再异步处理</figcaption>
</figure>

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/peak-traffic.png">
    <picture>
      <source type="image/webp" srcset="images/peak-traffic.png.720.webp 720w, images/peak-traffic.png.1440.webp 1440w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/peak-traffic.png" alt="消息队列缓冲请求高峰前后的业务负载对比" width="4340" height="2392" loading="lazy">
    </picture>
  </button>
  <figcaption>消息队列缓冲请求高峰前后的业务负载对比</figcaption>
</figure>

RabbitMQ 根据路由键和绑定关系把消息送到相应队列。排查时需要区分**队列积压**和**重复投递**。积压会拉长等待时间。如果消费者已执行操作，但在确认消息之前中断，消息就可能再次交给消费者。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/rabbitmq-routing.png">
    <picture>
      <source type="image/webp" srcset="images/rabbitmq-routing.png.720.webp 720w, images/rabbitmq-routing.png.1440.webp 759w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/rabbitmq-routing.png" alt="RabbitMQ 交换机、绑定关系、队列与消费者" width="759" height="522" loading="lazy">
    </picture>
  </button>
  <figcaption>RabbitMQ 交换机、绑定关系、队列与消费者</figcaption>
</figure>

## 7. 两道去重检查

### 7.1 入队前筛选事件

监听服务先判断节点和状态，再为需要执行的事件生成去重键。多个进程同时收到相同回调时，只有成功写入 Redis 的进程可以提交任务。这样能在高峰期减少队列中重复的工作。

### 7.2 执行前检查业务记录

Worker 在调用网络系统前，还要检查这项操作是否已经完成。这里关注的是**审批实例和业务动作**。同一实例可能包含多项合法操作，只按实例编号去重会误伤后续任务。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/approval-architecture.svg">
    <img src="images/approval-architecture.svg" alt="重构后的审批服务在监听端用短期键过滤重复事件，在消费端用业务完成记录检查重复执行" width="1200" height="600" loading="lazy">
  </button>
  <figcaption>重构后的审批服务在监听端和消费端分别检查重复事件与业务执行记录</figcaption>
</figure>

| 检查位置 | 要回答的问题 | 处理方式 |
| --- | --- | --- |
| 监听端 | 这条回调是否已接收？ | 用带过期时间的 Redis 键抢占处理资格，过滤重复推送。 |
| 消费端 | 这项网络操作是否已成功？ | 查询业务记录，已完成则跳过，未完成时协调并发执行。 |

入口的短期锁与业务完成记录有不同的生命周期。锁用于协调正在执行的任务，完成记录用于识别之后到达的重试。后者的保留时间应覆盖事件重发和队列延迟。

## 8. 如何验证去重效果

测试时，先让一条正常事件走完流程，再用 Postman 重放相同请求。按审批实例编号关联 API 日志、Celery 日志与业务结果，分别确认收到几次回调、产生几个任务，以及网络系统实际执行了几次。

| 测试场景 | 预期结果 |
| --- | --- |
| 首次收到有效的审批通过事件 | 创建任务，执行网络操作，保存结果。 |
| 重放同一条回调 | 监听端识别重复事件，不再入队。 |
| 同一或签节点先通过、再收到其他人的完成通知 | 只处理通过事件，跳过其余通知。 |
| Worker 再次收到已完成的任务 | 读到完成记录，跳过网络操作。 |

排查中还遇到过 Worker 重复消费同一任务的情况。仅看接口日志无法判断网络操作是否重复。需要继续核对执行记录，尤其要检查外部调用已成功、完成记录却还没写入的时间窗口。

## 9. 幂等方案与实现细节

如果一次操作与重复多次操作对业务状态的影响相同，就称这个操作具有幂等性。每次请求的返回值可以不同。例如，第一次执行绑定返回“成功”，再次提交返回“已绑定”，最终的绑定关系相同。

<details>
<summary>查看幂等的数学表达与请求示意图</summary>

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/idempotence.png">
    <picture>
      <source type="image/webp" srcset="images/idempotence.png.720.webp 430w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/idempotence.png" alt="对同一个结果再次应用函数，结果保持不变" width="430" height="295" loading="lazy">
    </picture>
  </button>
  <figcaption>对同一个结果再次应用函数，结果保持不变</figcaption>
</figure>

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/repeated-requests.png">
    <picture>
      <source type="image/webp" srcset="images/repeated-requests.png.720.webp 720w, images/repeated-requests.png.1440.webp 1050w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/repeated-requests.png" alt="客户端重复发起请求，服务端保持资源的最终状态一致" width="1050" height="571" loading="lazy">
    </picture>
  </button>
  <figcaption>客户端重复发起请求，服务端保持资源的最终状态一致</figcaption>
</figure>

</details>

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/deduplication-layers.png">
    <picture>
      <source type="image/webp" srcset="images/deduplication-layers.png.720.webp 720w, images/deduplication-layers.png.1440.webp 1048w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/deduplication-layers.png" alt="从客户端、服务端到数据写入层逐步控制重复操作" width="1048" height="205" loading="lazy">
    </picture>
  </button>
  <figcaption>从客户端、服务端到数据写入层逐步控制重复操作</figcaption>
</figure>

### 9.1 客户端控制重复提交

提交后立即禁用按钮，成功后跳转到结果页，可以减少连点以及刷新页面造成的重复提交。网络重试和服务间回调仍需由服务端处理。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/submit-once.gif">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="images/submit-once.gif.720.webp">
      <img src="images/submit-once.gif" alt="提交按钮点击后置灰，避免连续触发" width="364" height="338" loading="lazy">
    </picture>
  </button>
  <figcaption>提交按钮点击后置灰，避免连续触发</figcaption>
</figure>

### 9.2 服务端识别重复请求

**服务端签发令牌。** 客户端先申请令牌，再携带令牌提交业务请求。服务端需要原子地校验并消费令牌，避免两个请求同时通过检查。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/server-token.png">
    <picture>
      <source type="image/webp" srcset="images/server-token.png.720.webp 720w, images/server-token.png.1440.webp 1052w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/server-token.png" alt="两次请求完成令牌申请与业务提交" width="1052" height="716" loading="lazy">
    </picture>
  </button>
  <figcaption>两次请求完成令牌申请与业务提交</figcaption>
</figure>

**客户端生成标识。** 客户端在首次提交之前生成唯一标识，重试时沿用同一个值。服务端尝试将它写入 Redis，以写入结果判断是否首次收到请求。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/client-token.png">
    <picture>
      <source type="image/webp" srcset="images/client-token.png.720.webp 720w, images/client-token.png.1440.webp 983w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/client-token.png" alt="客户端携带请求标识，服务端用一次条件写入判断是否重复" width="983" height="631" loading="lazy">
    </picture>
  </button>
  <figcaption>客户端携带请求标识，服务端用一次条件写入判断是否重复</figcaption>
</figure>

### 9.3 消费端识别已处理的任务

可以按消息 ID 查询消费记录，也可以按业务键查询执行结果。前者适合识别同一消息的重投，后者还能识别不同消息对应同一业务操作的情况。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/message-check.svg">
    <img src="images/message-check.svg" alt="消费者收到消息后检查 Redis 中是否存在该 message id，再决定是否消费" width="960" height="540" loading="lazy">
  </button>
  <figcaption>消费者根据消息标识查询 Redis 中的处理记录</figcaption>
</figure>

原方案使用 `EXISTS` 查询标记。下面的 Python 示例将判断逻辑简化为一个布尔值。

```python
def has_completed(redis_client, request_key):
    return bool(redis_client.exists(request_key))
```

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/key-existence.png">
    <picture>
      <source type="image/webp" srcset="images/key-existence.png.720.webp 680w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/key-existence.png" alt="Redis 中存在键与不存在键时的判断分支" width="680" height="590" loading="lazy">
    </picture>
  </button>
  <figcaption>Redis 中存在键与不存在键时的判断分支</figcaption>
</figure>

两个 Worker 可能同时查到“尚未处理”，随后各自执行一次。单独查询无法排除这个竞争窗口。数据库唯一约束可以拒绝重复插入，Redis 的条件写入则可以在执行前选出一个处理者。

### 9.4 悲观锁与乐观锁

**悲观锁**先锁定需要更新的记录。下面用只剩一件商品的库存说明两个并发事务如何协调。事务 A 锁定库存行后，事务 B 对同一行的加锁读取需要等待。A 提交后，B 读到库存为零，不能继续扣减。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/row-lock.png">
    <picture>
      <source type="image/webp" srcset="images/row-lock.png.720.webp 720w, images/row-lock.png.1440.webp 742w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/row-lock.png" alt="两个事务竞争同一条库存记录的行锁" width="742" height="590" loading="lazy">
    </picture>
  </button>
  <figcaption>两个事务竞争同一条库存记录的行锁</figcaption>
</figure>

```sql
BEGIN;
SELECT num FROM t_goods WHERE id = 2 FOR UPDATE;
UPDATE t_goods SET num = num - 1 WHERE id = 2 AND num > 0;
COMMIT;
```

<details>
<summary>查看锁的获取、等待与释放过程</summary>

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/lock-sequence.png">
    <picture>
      <source type="image/webp" srcset="images/lock-sequence.png.720.webp 720w, images/lock-sequence.png.1440.webp 1073w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/lock-sequence.png" alt="持锁事务修改共享资源，释放后等待者继续执行" width="1073" height="322" loading="lazy">
    </picture>
  </button>
  <figcaption>持锁事务修改共享资源，释放后等待者继续执行</figcaption>
</figure>

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/lock-contention.png">
    <picture>
      <source type="image/webp" srcset="images/lock-contention.png.720.webp 423w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/lock-contention.png" alt="多个事务竞争同一资源时的访问顺序" width="423" height="338" loading="lazy">
    </picture>
  </button>
  <figcaption>多个事务竞争同一资源时的访问顺序</figcaption>
</figure>

</details>

**乐观锁**在写入时核对版本号。两个事务都读取到库存为 1、版本为 0，先更新的事务将版本改为 1。后续事务仍使用旧版本作为条件，更新行数为 0，需要重新读取并判断。

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/version-check.png">
    <picture>
      <source type="image/webp" srcset="images/version-check.png.720.webp 720w, images/version-check.png.1440.webp 1306w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/version-check.png" alt="版本检查识别两个并发写入之间的冲突" width="1306" height="561" loading="lazy">
    </picture>
  </button>
  <figcaption>版本检查识别两个并发写入之间的冲突</figcaption>
</figure>

```sql
UPDATE t_goods
SET num = num - 1, version = version + 1
WHERE id = 2 AND version = 0 AND num > 0;
```

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/stock-version.png">
    <picture>
      <source type="image/webp" srcset="images/stock-version.png.720.webp 720w, images/stock-version.png.1440.webp 1440w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/stock-version.png" alt="第一次更新改变版本号，第二次更新不再匹配原条件" width="1600" height="651" loading="lazy">
    </picture>
  </button>
  <figcaption>第一次更新改变版本号，第二次更新不再匹配原条件</figcaption>
</figure>

| 对比项 | 悲观锁 | 乐观锁 |
| --- | --- | --- |
| 检查时机 | 修改前获取锁 | 提交更新时检查版本 |
| 发生冲突 | 等待或放弃获取锁 | 重新读取并判断是否重试 |
| 适用条件 | 冲突频繁，临界区较短 | 冲突较少，重试成本较低 |

两种锁都能协调并发更新。要识别前一个事务提交之后才到达的重复请求，还需要稳定的业务标识与执行记录。

### 9.5 Redis 条件写入与过期时间

`SETNX` 只在键不存在时写入。第一次写入返回 `1`，同一个键再次写入返回 `0`，原值保持不变。

```text
> SETNX approval:demo worker-a
(integer) 1
> SETNX approval:demo worker-b
(integer) 0
> GET approval:demo
"worker-a"
```

<figure>
  <button type="button" class="article-image-trigger" aria-haspopup="dialog" data-original="images/client-token.png">
    <picture>
      <source type="image/webp" srcset="images/client-token.png.720.webp 720w, images/client-token.png.1440.webp 983w" sizes="(max-width: 960px) 90vw, 740px">
      <img src="images/client-token.png" alt="多个请求使用同一标识时，只有首次条件写入成功" width="983" height="631" loading="lazy">
    </picture>
  </button>
  <figcaption>多个请求使用同一标识时，只有首次条件写入成功</figcaption>
</figure>

需要超时时，可以用一条 `SET` 命令同时完成条件写入和过期时间设置，避免进程在两条命令之间中断。下面用 30 秒演示短期占用。

```text
> SET approval:lock:demo worker-a NX PX 30000
OK
> SET approval:lock:demo worker-b NX PX 30000
(nil)
```

| 参数 | 含义 |
| --- | --- |
| `NX` / `XX` | 仅在键不存在或已存在时写入。 |
| `EX` / `PX` | 分别以秒或毫秒设置有效期。 |
| `KEEPTTL` | 保留键原有的过期时间。 |

下面的 Python 示例对应两道去重检查。监听端收到事件时尝试写入短期标记，返回值只表示本次是否获得入队资格。

```python
def claim_event(redis_client, event_key, ttl_seconds):
    return bool(redis_client.set(
        event_key, "received", nx=True, ex=ttl_seconds
    ))
```

消费端在业务执行前尝试获取互斥锁，在锁内检查完成标记，并在成功后写入结果。示例用不同的键区分执行锁和完成记录。

```python
def process_once(redis_client, key, execute, lock_ttl, done_ttl):
    lock = redis_client.lock(f"lock:{key}", timeout=lock_ttl)
    if not lock.acquire(blocking=False):
        return "busy"

    try:
        if has_completed(redis_client, f"done:{key}"):
            return "completed"
        execute()  # 失败时抛出异常，不写入完成标记
        redis_client.set(f"done:{key}", "ok", ex=done_ttl)
        return "success"
    finally:
        lock.release()
```

示例省略了锁续期、入队失败后的补偿和重试调度。若网络操作成功后进程退出，Redis 中可能没有完成标记。此时应先核对网络系统的实际状态，或由下游按同一业务标识去重，再决定是否重试。

## 10. 项目复盘

这次排查的关键是区分**事件、任务和业务结果**。一个审批节点可以产生多条事件，一条任务也可能被多次投递。只有明确哪一项网络操作不能重复，才能选对去重键、决定记录要保留多久，并在异常重试时判断是否还需要执行。
