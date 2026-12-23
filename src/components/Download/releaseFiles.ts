export const repositoryUrl = "https://github.com/k-kobetskoy/power-explorer-app";

export const latestReleaseApi = "https://api.github.com/repos/k-kobetskoy/power-explorer-app/releases/latest";

export function releaseFileNames(version: string) {
  return {
    windows: `Power-Explorer-Setup-${version}.exe`,
    macArm64: `Power-Explorer-${version}-mac-arm64.dmg`,
    macX64: `Power-Explorer-${version}-mac-x64.dmg`,
    extension: `Power-Explorer-${version}-extension.zip`,
  };
}

export type ReleaseFile = keyof ReturnType<typeof releaseFileNames>;
