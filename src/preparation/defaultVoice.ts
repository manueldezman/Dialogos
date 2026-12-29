import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";

export async function ensureDefaultVoiceUri(): Promise<string> {
  const dir = new Directory(Paths.document, "voice-sample");
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }

  const target = new File(dir, "default-voice.wav");
  if (target.exists && (target.size ?? 0) > 0) {
    return target.uri;
  }

  const defaultVoiceAsset = require("../../assets/voices/default.wav") as number;
  const asset = Asset.fromModule(defaultVoiceAsset);
  await asset.downloadAsync();
  const sourceUri = asset.localUri ?? asset.uri;
  if (!sourceUri) {
    throw new Error("The default voice sample could not be loaded.");
  }

  const source = new File(sourceUri);
  source.copy(target);
  return target.uri;
}
