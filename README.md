# 星流画布

一个可本地运行、支持 OpenAI 兼容中转 API 的无限创作画布。画布数据保存在浏览器 `localStorage`，API Key 只保存在当前浏览器会话，不会写入导出的 JSON。

视觉为 Google Material 3 风格（见 `DESIGN.md`）：浅色默认、Google 蓝单主色、无渐变、无装饰。

## 本地运行

```bash
npm install
npm run dev
```

打开 <http://127.0.0.1:4173>。

## 生产运行

```bash
npm run build
npm start
```

## 中转 API

点击右上角“API 设置”，填写：

- 请求地址：例如 `https://api.example.com/v1`
- API Key
- 图片模型、文本模型
- 如中转站路径不同，可在“专家设置”修改模型列表、图片生成、文本生成路径

默认适配 OpenAI 兼容接口：

- `GET /models`
- `POST /images/generations`
- `POST /chat/completions`

API Key 只需填写 Token 本体（通常以 `sk-` 开头），不要手动添加 `Bearer ` 前缀。应用会自动清理误粘贴的前缀和首尾空格。

也可通过环境变量为本地服务提供默认配置：

```bash
RELAY_BASE_URL=https://api.example.com/v1 RELAY_API_KEY=sk-xxx npm run dev
```

## 已实现

- 无限画布平移、缩放与重置视图
- 节点拖拽、删除、添加、自动整理
- 点击端口创建节点连线
- 灵感便签、文本生成、图片生成、结果预览节点
- OpenAI 兼容中转 API 本地代理
- 模型列表识别
- 本地自动保存、撤销/重做
- 工作区 JSON 导入/导出
- 深色/浅色主题（首次打开跟随系统偏好）
