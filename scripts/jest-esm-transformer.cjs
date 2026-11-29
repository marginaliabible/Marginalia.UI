const ts = require('typescript');

/**
 * Jest loads tests as CommonJS and cannot parse ESM-only packages such as rehype-raw.
 * Transpile those packages (see transformIgnorePatterns in jest.config.js) to CJS.
 */
module.exports = {
  process(sourceText, sourcePath) {
    const { outputText } = ts.transpileModule(sourceText, {
      compilerOptions: {
        allowJs: true,
        esModuleInterop: true,
        module: ts.ModuleKind.CommonJS,
        moduleDetection: ts.ModuleDetectionKind.Force,
        target: ts.ScriptTarget.ES2022,
      },
      fileName: sourcePath,
    });
    return { code: outputText };
  },
};
