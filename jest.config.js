const fs = require('fs');
const path = require('path');

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function readPackageJson(name, fromDirectory) {
  let directory = fromDirectory;
  while (true) {
    const candidate = path.join(directory, 'node_modules', ...name.split('/'), 'package.json');
    if (fs.existsSync(candidate)) {
      return {
        directory: path.dirname(candidate),
        packageJson: JSON.parse(fs.readFileSync(candidate, 'utf8')),
      };
    }
    const parent = path.dirname(directory);
    if (parent === directory) {
      return null;
    }
    directory = parent;
  }
}

/**
 * rehype-raw and much of its unified/hast dependency tree are ESM-only.
 * Jest runs as CommonJS, so those packages must be transpiled instead of ignored.
 * package.json "exports" often hides the manifest, so resolve it from node_modules directly.
 */
function collectEsmDependencyNames(rootPackage) {
  const seen = new Set();
  const esmNames = [];
  const pending = [{ name: rootPackage, fromDirectory: __dirname }];

  while (pending.length > 0) {
    const { name, fromDirectory } = pending.pop();
    if (!name || seen.has(name)) {
      continue;
    }
    seen.add(name);

    const installed = readPackageJson(name, fromDirectory);
    if (!installed) {
      continue;
    }

    if (installed.packageJson.type === 'module') {
      esmNames.push(name);
    }

    const dependencies = {
      ...installed.packageJson.dependencies,
      ...installed.packageJson.peerDependencies,
      ...installed.packageJson.optionalDependencies,
    };
    for (const dependency of Object.keys(dependencies)) {
      pending.push({ name: dependency, fromDirectory: installed.directory });
    }
  }

  esmNames.sort();
  return esmNames;
}

const esmPackages = collectEsmDependencyNames('rehype-raw');
const esmPattern = esmPackages.map(escapeRegExp).join('|');

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
  moduleNameMapper: {
    '\\.(css|scss|sass)$': 'identity-obj-proxy',
    '^@marginalia/sanctum$': '<rootDir>/src/sanctum/stub.ts',
    '^@marginalia/host/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        jsx: 'react-jsx'
      }
    }],
    ...(esmPattern
      ? { [`/node_modules/(${esmPattern})/.+\\.m?js$`]: '<rootDir>/scripts/jest-esm-transformer.cjs' }
      : {}),
  },
  transformIgnorePatterns: esmPattern
    ? [`/node_modules/(?!(.*node_modules/)?(${esmPattern})/)`]
    : ['/node_modules/'],
  testMatch: [
    '**/__tests__/**/*.ts?(x)',
    '**/?(*.)+(spec|test).ts?(x)'
  ],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/main.tsx',
    '!src/vite-env.d.ts'
  ]
};
