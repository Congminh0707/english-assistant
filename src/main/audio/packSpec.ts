// Gói âm thanh bài nghe tạo sẵn (node scripts/audio/build-listening-audio.mjs) — đăng lên GitHub Release của dự án
// (tag `listening-audio-<ver>`, pre-release nên không ảnh hưởng cập nhật app). Điền size + sha256 sau khi build.
// `base` = gói đầy đủ; `addons` = gói bổ sung (chỉ clip mới, `--addon-from`) theo thứ tự phát hành — docs/15 §6b.
import { LISTENING_PACK_ID } from '@shared/audioPack'
import type { AudioPackPart, AudioPackSpec } from './AudioPackManager'

const RELEASES = 'https://github.com/Congminh0707/english-assistant/releases/download'
const packUrl = (version: string): string =>
  `${RELEASES}/listening-audio-${version}/listening-audio-${version}.zip`

const BASE_VERSION = '1.9.0'

const BASE: AudioPackPart = {
  version: BASE_VERSION,
  url: packUrl(BASE_VERSION),
  size: 359983378,
  sha256: 'e3d1ed1698a2a560c6381e07caecf22ff8a9881ffa47cc95cd44c25d1246cd06'
}

/** Gói bổ sung đã phát hành, cũ → mới. Thêm mục mới ở cuối: `{ version, url: packUrl(version), size, sha256 }` */
const ADDONS: AudioPackPart[] = [
  {
    version: '1.9.1',
    url: packUrl('1.9.1'),
    size: 9217,
    sha256: '6124975131e5c2079111ee22675d26ca5e40ca850fcd30c33f97d5c41416266e'
  }
]

export const LISTENING_AUDIO_PACK: AudioPackSpec = {
  id: LISTENING_PACK_ID,
  base: BASE,
  addons: ADDONS
}
