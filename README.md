# v-scroll

[Demo](https://zzp0753.github.io/v-scroll/)

原生 Web Components 自定义滚动条组件。

本项目根据要求实现，不使用 React、Vue 等前端框架。组件目标是提供一个可以包裹任意 DOM 内容的 `<v-scroll>` 标签，并用真实原生滚动容器配合自定义轨道与滑块实现滚动条外观接管。

## 本地开发

安装依赖：

```bash
bun i
```

启动开发服务器：

```bash
bun run dev
```

构建：

```bash
./build.sh
```

Windows 本地验证可使用：

```powershell
bun run build
```

## 使用方式

```html
<v-scroll>
  <section>
    <h2>Welcome to vibe 0</h2>
    <p>任意 DOM 内容</p>
  </section>
</v-scroll>
```

入口模块需要注册组件：

```js
import "./src/v-scroll.js";
```

## 主题机制

页面通过 Import Map 指定主题路径：

```html
<script type="importmap">
  {
    "imports": {
      "$/": "/themes/default/"
    }
  }
</script>
```

组件内部通过以下方式加载主题：

```js
import CSS from "$/v-scroll.js";
```

Vite 插件会读取 `src/themes/default/v-scroll.css`，压缩后生成 `public/themes/default/v-scroll.js`。

外部可通过 `::part` 和 CSS 变量定制轨道与滑块：

```css
v-scroll {
  --v-scroll-bar-bg: #c8c8c8;
  --v-scroll-bar-bg-hover: #a8a8a8;
  --v-scroll-bar-bg-active: #888888;
}
```

