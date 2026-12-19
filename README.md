# 17 陶仙居扫码点单智能体

## 独立交付入口

[三端免登录体验](https://txj.resgaokao.com/saig/17/demo/) · 在同一浏览器切换商家、顾客和后厨。商家点“桌码”后可让另一部手机扫码点餐。请允许本站 Cookie，模拟门店保留 24 小时。重置恢复初始菜单、清空本店订单并作废已发桌码。

[GitHub 仓库](https://github.com/Bruvis625/saig-txj-17-ordering) · [本题公网地址](https://txj.resgaokao.com/saig/17/) · [视频](演示视频.mp4) · [一页说明 PDF](docs/一页说明.pdf) · [交付核对与项目管理](docs/交付核对.md) · [真实 LOG](logs/)

录制旁白使用 Windows 的 [Microsoft 系统语音合成](https://learn.microsoft.com/dotnet/api/system.speech.synthesis.speechsynthesizer)，字幕随片提供。

顾客在微信内打开带桌号的点单网页，按预算或口味筛选，听菜名和价格，选择堂食或打包。店主维护菜单，后厨接收订单并回传制作进度。示例菜单和价格为虚构数据，订单用于演示，到店付款。

## 运行

安装 [Node.js 24](https://nodejs.org/zh-cn/download)，在本目录双击 `启动.cmd` 或运行 `node start.cjs`。不需要安装第三方运行包。启动后保持窗口打开，按 Ctrl+C 停止。首次运行从 `database/app.sqlite` 复制 27 道菜到 `database/runtime.sqlite`，日志在 `logs/`。自检命令 `node service/check.cjs` 只使用内存库。

| 入口 | 操作 |
|---|---|
| [本机点餐 · 8 桌](http://127.0.0.1:33910/?table=8) | 输入“20 元以内不辣的面”，点“问菜单”，点“听推荐”朗读当前在售菜品。 |
| [店主后台](http://127.0.0.1:33912/admin) | 新菜、编辑配料与价格、标记售罄、生成桌码。 |
| [后厨收单](http://127.0.0.1:33913/kitchen) | 查看备注和打包要求，接单制作，确认出餐。 |
| [在线顾客演示](https://txj.resgaokao.com/saig/17/) | 云端独立数据库。演示订单不会到达本机后厨。 |

完整联调请使用同一实例的顾客、店主和后厨。手机无法访问电脑的回环地址，局域网扫码请按[技术与部署](docs/技术与部署.md)设置地址。顾客页无须账号，不采集微信身份，不接支付或打印机。请勿在查询和备注中输入个人资料。

## 推荐与语音来源

- 默认由 `service/recommend.js` 本地规则按价格、辣度、品类、食材及在售状态筛选，只更新菜品列表。配料为简述，涉及过敏原需向店员核实。
- 可选 [DeepSeek 开放平台](https://platform.deepseek.com/) 的 [Chat Completions 接口](https://api-docs.deepseek.com/zh-cn/api/create-chat-completion)。服务端只从环境变量 `DEEPSEEK_API_KEY` 读取凭据，`DEEPSEEK_MODEL` 可按账号可用型号指定，沿用旧项目默认配置值 `deepseek-flash`。启用后会向服务商发送查询文字与候选菜单，回答只接受候选编号。无密钥、请求失败或解析失败时采用本地结果。本次验收未调用外部模型。
- 27 条报价录音用 Windows Microsoft Huihui 系统中文语音离线合成，保存在 `web/voice/`。菜名或价格改变、新增菜品时使用 [浏览器语音合成](https://developer.mozilla.org/zh-CN/docs/Web/API/SpeechSynthesis)，依赖设备中文语音支持。设备不支持时可直接看菜名和价格。
- 菜品示意图沿用原项目 `service/art` 的 AI 示意素材，原始模型名称未记录，运行时不生成图片。页面使用 [Vue 3.5.21](https://github.com/vuejs/core/tree/v3.5.21)，离线桌码使用 [node-qrcode](https://github.com/soldair/node-qrcode) 核心模块和 [dijkstrajs](https://github.com/tcort/dijkstrajs)，许可证随附于 `vendor/`。

## 交付材料

[一页说明 PDF](docs/一页说明.pdf)　[可编辑说明](docs/一页说明.md)　[技术架构、数据库与部署](docs/技术与部署.md)　[验收与红线](docs/验收与红线.md)　[五张实测截图](screenshots/)
