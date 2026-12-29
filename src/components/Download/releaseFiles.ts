export const repositoryUrl = "https://github.com/k-kobetskoy/power-explorer-app";

export const chromeWebStoreUrl = "https://chromewebstore.google.com/detail/power-explorer/bobfgihhkncpamjefmmncmmafopemgch";

export const extensionId = chromeWebStoreUrl.split("/").at(-1)!;

/** The first release of the app that opens a share link. */
export const shareLinkVersion = "0.2.0";

export const latestReleaseApi = "https://api.github.com/repos/k-kobetskoy/power-explorer-app/releases/latest";

export function releaseFileNames(version: string) {
  return {
    windows: `Power-Explorer-Setup-${version}.exe`,
    macArm64: `Power-Explorer-${version}-mac-arm64.dmg`,
    macX64: `Power-Explorer-${version}-mac-x64.dmg`,
  };
}

export type ReleaseFile = keyof ReturnType<typeof releaseFileNames>;
