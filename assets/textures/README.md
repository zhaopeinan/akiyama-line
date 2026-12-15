# 生成材质

由 `magicart-image-gen`（gpt-image-2.6）生成，用于秋山线 Three.js 场景。

## 运行时文件

| 文件 | 用途 |
| --- | --- |
| `ballast.jpg` | 轨道道床碎石，2048×2048，镜像平铺，UV 约 2.6 m/tile |
| `grass_ground_v2_final.jpg` | 秋季草甸/裸土，2048×2048，镜像平铺，约 20 m/tile；源图做过轻微提亮 |
| `platform_concrete.jpg` | 站台与站房做旧混凝土，2048×2048，镜像平铺 |
| `sky_dusk.jpg` | 黄金时刻天空全景，4096×2048（高画质） |
| `sky_dusk_2k.jpg` | 同上，2048×1024（均衡/低画质） |

## 源文件

`source/` 保留生成时的 PNG 原图与调色预览，便于以后重新输出；这些文件不参与运行时加载。

## 说明

- 所有图片均由代码管线加载；加载失败时回退到原有的程序化材质/天空。
- 天空为等距柱状全景，同时用于湖面反射采样。
- 草地、道砟、混凝土使用镜像平铺隐藏接缝。
- 其余美术中，列车外装使用 `assets/models/game/transperth_2car.glb`（CC BY 4.0）；站台结构、信号机、隧道、水面与音效仍由代码程序化生成。

## 第三批：植被与驾驶室

| 文件 | 用途 |
| --- | --- |
| `foliage_broadleaf.jpg` / `foliage_conifer.jpg` | 阔叶/针叶叶簇细节，灰度贴图 × 实例色，用于 3D 树冠 |
| `bark.jpg` | 树干树皮 |
| `canopy_metal.jpg` | 站台雨棚金属屋面 |
| `cab_panel_metal.jpg` / `cab_seat_fabric.jpg` / `cab_floor_rubber.jpg` / `cab_wall_panel.jpg` | 驾驶室台面、座椅、地板、墙板 |
| `tree_broadleaf.png` / `tree_green.png` / `tree_conifer.png` / `tree_birch.png` | 品红背景抠出的四种照片级树木，用于 3 面交叉树牌替换多面体树 |
| `*_normal.png` | 从上述纹理派生的法线贴图，提供 PBR 明暗细节 |

天空全景同时用于 PMREM 环境反射和水面反射。第三批后场景仍是低多边形几何 + 写实 PBR 材质/树牌的混合风格。

## 第四批：远景与天气

| 文件 | 用途 |
| --- | --- |
| `mountain_ring.png` | 照片级秋季山脊，抠掉天空并镜像拼成无缝 360° 环，替换低模远山 |
| 天气 | 雨线、湿轨/湿地反光、雨刷、风挡雨滴和雨声均为程序化生成，不使用贴图 |

实机中可在菜单或暂停菜单切换「天气：晴 / 雨」。

## 夜空

- `sky_night_4k.jpg`：4096×2048 等距柱状深夜星空全景，用于「深夜回送」。
- `sky_night_2k.jpg`：2048×1024 低/均衡画质版本。
- 原始生成图：`source/sky_night_raw.png`。
