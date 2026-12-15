# 生成材质

由 `magicart-image-gen`（gpt-image-2.6）生成，用于秋山线 Three.js 场景。

运行时文件统一为 WebP，降低首屏下载体积；`source/` 保留生成时的 PNG 原图与调色预览，不参与运行时加载。

## 运行时文件

| 文件 | 用途 |
| --- | --- |
| `ballast.webp` | 轨道道床碎石，1024×1024，镜像平铺，UV 约 2.6 m/tile |
| `grass_ground_v2_final.webp` | 秋季草甸/裸土，1024×1024，镜像平铺，约 20 m/tile |
| `platform_concrete.webp` | 站台与站房做旧混凝土，1024×1024，镜像平铺 |
| `sky_dusk.webp` | 黄金时刻天空全景，2048×1024（高画质） |
| `sky_dusk_2k.webp` | 同上，1024×512（均衡/低画质） |
| `foliage_broadleaf.webp` / `foliage_conifer.webp` | 阔叶/针叶叶簇细节，灰度贴图 × 实例色 |
| `bark.webp` / `canopy_metal.webp` | 树干树皮、站台雨棚金属屋面 |
| `cab_*.webp` | 驾驶室台面、座椅、地板、墙板 |
| `tree_*.webp` | 四种照片级树木，用于 3 面交叉树牌 |
| `*_normal.webp` | 从上述纹理派生的法线贴图，512×512，提供 PBR 明暗细节 |
| `mountain_ring.webp` | 照片级秋季山脊，抠掉天空并镜像拼成无缝 360° 环 |
| `sky_night_4k.webp` / `sky_night_2k.webp` | 深夜星空全景，高画质 / 均衡低画质 |

## 说明

- 所有运行时图片均由代码管线加载；加载失败时回退到原有的程序化材质/天空。
- 天空为等距柱状全景，同时用于湖面反射采样和 PMREM 环境反射。
- 草地、道砟、混凝土使用镜像平铺隐藏接缝。
- 原始生成 PNG 保留在 `source/`；法线贴图的高分辨率版本在 `source/normals/`。
- 其余美术中，列车外装使用 `assets/models/game/transperth_2car.glb`（CC BY 4.0）；站台结构、信号机、隧道、水面与音效仍由代码程序化生成。
- 天气（雨线、湿轨/湿地反光、雨刷、风挡雨滴、雷雨）均为程序化生成，不使用贴图。
