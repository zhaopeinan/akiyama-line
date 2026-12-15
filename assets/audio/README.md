# 音频资产

本目录只存放在浏览器中直接播放的音频文件；无第三方版权音乐。

## 车站广播

- `pa_approach_0..5.mp3`：列车前方到站广播（青川/茶畑/云岭/湖畔/溪桥/松谷）。
- `pa_arrive_0..5.mp3`：到站开门广播。
- `pa_depart_0..5.mp3`：关门发车、下一站广播。
- `pa_express_out.mp3` / `pa_express_return.mp3`：急行服务专用发车广播。

广播使用 macOS `say -v Tingting` 离线合成，再用 ffmpeg 做高通/低通、压缩和轻混响，模拟车站 PA 音色。

## 环境音乐

- `akiyama_menu.mp3`：主菜单；`akiyama_ambient.mp3`：白天/雾/雨；`akiyama_night.mp3`：深夜回送；`akiyama_shunt.mp3`：松谷调车；`akiyama_rain.mp3`：降雨；`akiyama_fog.mp3`：浓雾。均为 28 秒无缝循环，48 kHz 源转 160 kbps MP3。
- 由 magicart-music-gen 生成（30 秒、72 BPM、A minor、seed 20261214），再以 2 秒余弦交叉淡化折叠成循环。
- 六个循环源 WAV：`source/akiyama_{menu,dusk_theme,night,shunt,rain,fog}_raw.wav`；结算成功/失败 sting 源 WAV：`source/akiyama_result_{success,fail}_raw.wav`；会话/提示词见 `MANIFEST.md`。
- 结算页播放 8 秒成功/失败提示音，播放时环境音乐自动 ducking。
- 原程序化 64 秒版本保留为 `source/akiyama_ambient_procedural.mp3`。
- 车站广播播放时，音乐总线会自动压低到 28%，广播结束后恢复。


音乐/广播音量可在暂停菜单中独立调节；静音按钮会同时停止广播。
