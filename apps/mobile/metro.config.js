const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

const WORKSPACE_ENTRYPOINTS = {
  '@schoolride/types': path.resolve(workspaceRoot, 'packages/types/dist/index.js'),
  '@schoolride/validators': path.resolve(workspaceRoot, 'packages/validators/dist/index.js'),
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (WORKSPACE_ENTRYPOINTS[moduleName]) {
    return {
      filePath: WORKSPACE_ENTRYPOINTS[moduleName],
      type: 'sourceFile',
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
