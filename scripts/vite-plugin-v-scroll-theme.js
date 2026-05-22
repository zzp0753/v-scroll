import { dirname, resolve } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { transform } from "lightningcss";

const makeJsModule = (css) => `export default ${JSON.stringify(css)};\n`;

const minifyCss = (css, source_path) => {
  const result = transform({
    code: Buffer.from(css),
    filename: source_path,
    minify: true,
  });

  return result.code.toString();
};

const writeThemeModule = async (root, input, output) => {
  const input_path = resolve(root, input),
    output_path = resolve(root, output),
    css = await readFile(input_path, "utf8"),
    min_css = minifyCss(css, input_path);

  await mkdir(dirname(output_path), { recursive: true });
  const module_code = makeJsModule(min_css);
  await writeFile(output_path, module_code, "utf8");
  return module_code;
};

export const makeThemeModule = ({ input, output }) => {
  const VIRTUAL_ID = "$/v-scroll.js",
    RESOLVED_VIRTUAL_ID = "\0v-scroll-theme-module";
  let root_path = "",
    module_code = "";

  return {
    name: "v-scroll-theme-module",
    resolveId(source) {
      if (source === VIRTUAL_ID) {
        return RESOLVED_VIRTUAL_ID;
      }
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_ID) {
        return module_code;
      }
    },
    async configResolved(config) {
      root_path = config.root;
      module_code = await writeThemeModule(root_path, input, output);
    },
    async buildStart() {
      module_code = await writeThemeModule(root_path, input, output);
    },
    async handleHotUpdate(ctx) {
      const input_path = resolve(root_path, input);

      if (ctx.file === input_path) {
        module_code = await writeThemeModule(root_path, input, output);
      }
    },
  };
};
