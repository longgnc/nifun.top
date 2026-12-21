# 庭院书房实时场景

源文件以米为单位。Blender 5.3 背景任务在仓库根目录执行下列命令，输出到 src/assets/garden 和仓库相邻的 output/NifunGarden 目录。材质生成依赖 NumPy 和 Pillow。首次构建漫游前先按下文准备角色文件，之后使用 npm ci 和 npm run build。

```sh
python tools/garden/grain.py
python tools/garden/bark.py
blender -b --factory-startup --python tools/garden/study.py
blender -b --factory-startup --python tools/garden/maple.py
blender -b --factory-startup --python tools/garden/tree_lod.py
node --test tests/world.test.mjs tests/garden.test.mjs tests/interactive-modules.test.cjs
```

- 书房为分材质的实体网格。树干有连续环线，枝梢的 tips 数据以米为单位导出给 Three.js 生成冠层。树皮、木纹、石纹为程序生成的 4096 像素平铺纹理。
- 默认角色 Riko，切换后记住上一次选择，第二个角色按需加载。两人各有一把飞剑。衣发使用分层骨骼弹簧，没有完整布料碰撞。旧版 traveller.py 仅保留作历史模型生成工具。
- 地形、村落、花草、云、水面和漫游控制见 src/world。庭院窗口与全屏共用相机和画布。全屏右上角的「画质」默认自动，按浏览器的设备像素比和窗口大小渲染，上限 4K。持续低于约 47 帧时降低分辨率，稳定在约 56 帧以上后逐级恢复。短暂卡顿或长时间挂起不会直接触发降档。
- 手动可锁定 720p、1080p、2K（1440p）或 4K（2160p）。画布保持窗口宽高比，同时限制长边和像素总数。工具栏显示实际渲染尺寸，选择保存在当前浏览器的 nifun-garden-quality 中。手动档不会随帧率降档，流畅度取决于设备。
- src/world/surfaces.js 为石板、山岩、瓦面、木材和灯笼等共用一张程序纹理。花草和建筑按距离切换细节，远处用简化网格。
- 近景保留原树木，外层复用 Blender 简化枝干与叶簇。静态实例按空间分组，镜头移动时更新可见部分。水面逐帧更新波纹，分时刷新反射。实现参考 [云溪古镇](https://github.com/longgnc/webgl-town-showcase/blob/ab6aacd45aeae5a27605b14a886b30e48a04ae76/云溪古镇/town.js) 和 [Petalwake](https://github.com/jjcm/petalwake/tree/25443cef0eba802052d9ef24c94ba3c4157b6f2e/src)。
- src/world/relief.js 在创建地形时沿八个方向计算天空遮蔽，岩峰、树干、瓦面和花草有近远两套网格。src/world/optics.js 在支持硬件加速的浏览器中保留主画布分辨率，利用半分辨率深度遮蔽和六分之一宽高的高光缓冲合成画面。软件渲染路径跳过后处理。
- 运行 node --test tests/relief.test.mjs 可检查几何数据、坡面遮蔽和细节预算。以 76f95da 的典型网格作为对照，近景岩峰 936 → 6268，林地树干与枝条 226 → 6416，单层主屋面 1440 → 12096，双瀑水幕 21504 → 133216，单位为三角形。场景按视距与视锥选择实际绘制的几何。以上数字不代表整帧负载或主观画质倍数。
- 软件渲染器下首页按主题循环播放 preview-day.mp4 或 preview-night.mp4，均由庭院实景录制，点击后按需启动低负载漫游。缺少 WebGL 2 时只能预览。关闭动态效果时使用静态画面。
- 拖动环视，滚轮缩放，WASD 移动，E 加速，C 切换角色，F 御剑。空格在地面跳跃，空中上升，Shift 下降，离可落脚地面不超过 2.5 米时按 F 落地。手机可用屏幕按钮。Esc 返回首页。
- 远处树冠使用带透明裁切的叶簇，村落使用复用建筑部件。主书房有内景，远景建筑没有完整室内。地形可活动范围约为 693 × 693 米，面积 480,500 平方米，为原来的 5 倍。最高飞行高度为世界坐标 218 米。游览菜单可到达八个地面位置和两个空中视角。atlas.js 中的街道和分区数据决定地形、建筑、步行和御剑避障。瀑布为曲面流水和喷溅特效，没有流体物理模拟。

## 角色资源

仓库的 [蓬莱骑乘资产](../../蓬莱骑乘资产/) 目录保存了可编辑的 Blender 工程、动作库、鞍具、原始署名、制作脚本和验收记录。归档按制作时的状态保留，其中的脚本依赖原工作目录。各项素材沿用各自的授权与署名要求。

当前漫游使用的 8 个 GLB 已放入 `public/assets/avatars/`，克隆后可直接构建。更新模型时，请同时更新归档中的「-网页.glb」和对应的运行文件。下方的 Unity 转换流程仅用于恢复旧版资源。旧版 `keqing.glb` 未收录，需要它的旧版双角色测试在缺少文件时会跳过。

将 Riko 1.3 与刻晴 2 的模型、贴图和 FBX 动作分别按 Unity 的 Assets 目录结构放到仓库旁的 avatar-source/riko 和 avatar-source/keqing 下。只需要 Riko 包的 Assets/Suriyun/Animations、Assets/Suriyun/Riko 和刻晴包的 Assets/keqing。无需运行 Unity 脚本。

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/garden/sample_motion.py -- ../avatar-source/riko/Assets/Suriyun ../avatar-source/actions.json
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/garden/avatars.py -- ../avatar-source public/assets/avatars
node --test tests/world.test.mjs
```

sample_motion.py 从 Riko 的 18 组动作提取骨骼姿态。avatars.py 根据各自绑定姿势重定向到两套骨架。src/world 下的 traveller.js 负责动作混合，wardrobe.js 模拟衣发惯性，blades.js 生成铃月和霆霓，wake.js 用固定容量的轨迹采样和实例化花瓣实现双侧尾迹。

### 街巷、水岸与座驾

- masonry.js 生成有厚度的错缝路板和圆角桥板。joinery.js 生成桥栏透雕、花心、灯座和窗楣。riparian.js 沿水面和地形的交线布置水岸石与花灌木。山塔、周围崖柱的高度与碰撞取自 atlas.js。
- goldsmith.js 按材质合并两把剑的缠柄、丝线、护翼、坠饰与镶座。以 5e14cb1 为基准，不计四条动态飘带，铃月刚性网格从 7412 增至 74532 个三角形，霆霓从 1788 增至 56396。每把剑合并成 6 个不透明网格。
- node --test tests/craft.test.mjs 检查近远景几何、桥板高度、悬崖通行净空和座驾顶点。统计对象是单件近景网格，不能据此推断整体观感或帧率。

### 北境与骑乘

从首页庭院进入，选「沈绯衣」或「玉玲珑」后可选择白龙或魔龙。「游览 → 循风巡游」沿北境航线飞行约 43 秒。移动、拖动视角或滚轮缩放可随时接管。F 起降，空格上升，Shift 下降，E 加速，C 切换角色。接近地面的空地才能降落。手机用左摇杆移动，推到底加速，右侧拖动环视，右下控制起降。

- pass.js 统一航线、地形接口与游览点。autumn.js 创建秋原、枫林和峡谷。weather.js 处理北境水面、光束、云雾与落叶。首页城市天气在 src/api/index.js 和 Weather.vue 中，和场景特效分开。
- 角色动作由 traveller.js 和 wardrobe.js 控制，companions.js 驱动坐骑。梨子使用 riko.glb，刻晴使用 thunder.glb，柯黛莉娅使用 cord.glb 和 lance.glb，沈绯衣使用 tang.glb，玉玲珑使用 yu.glb。白龙和魔龙分别使用 cloud.glb 和 mystic.glb。
- soundscape.js 使用 Web Audio 实时合成双声道环境音，依据相机朝向、角色位置、动画相位和速度调整。首次点进漫游才创建音频上下文。音效选择保存在当前浏览器的 nifun-garden-volume，和音乐播放器独立。
- 可运行 node --test tests/autumn.test.mjs tests/soundscape.test.mjs tests/world.test.mjs。浏览器验收还需检查实际音频、切后台、触屏双指与画质档位。

This work is based on "Dragon - Mystic (The Lost Ark)" (https://sketchfab.com/3d-models/dragon-mystic-the-lost-ark-99269fe832b348b29d942a3551d83473) by An0n23 (https://sketchfab.com/an0n23) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). Web preparation, rigging, wing and tail animation, rider attachment and colour changes by the site project.

### 骑姿、动作与导演模式

- 沈绯衣、玉玲珑可选魔龙或白龙，点击「导演模式」从金芒台开始飞行。去程 42.8 秒，返程 24 秒，飞回起点后悬停。移动、摇杆、拖动镜头、滚轮或「退出导演」均可接管。漫游的物理步长有上限，低帧率时实际时间可能延长。
- 徒步用 WASD 或上下左右移动，按住任意 Shift 或 E 进入 Run，梨子侧向用 Run_L 和 Run_R。触屏将摇杆推到底即可。飞行时 Shift 下降，空格上升，E 加速。
- 柯黛莉娅使用完整版 cord.glb，包含 56 个片段。J、K、L 触发三段出招，1 至 0 对应技能 A 至 J，R 吟唱，Z、X 跳舞，V 祈愿，G 挥手，P 拾取。移动会结束当前表演。动作面板按当前角色资源列出，部分片段供行走、跑步等状态自动使用。
- saddle.js 建立两套鞍具。riding.js 根据骨架动态求解膝肘姿势，将髋、手腕与脚踝定位到鞍具坐标系，动作库内的 Ride 为修正前的基础姿势。白龙以 biped_bone130 为参照，魔龙以躯干为参照。近距离环绕时，遮挡骑手的前景翼片会淡出。沈绯衣的 s 材质需保持不透明，皮肤区域的透明通道包含零值。
- streaming.js 以下载进度和初始化阶段计算进度条。进入漫游、画面稳定后一次只预取一个低优先级的模型文件。后台、低内存、省流、慢速网络和软件渲染时不启动新预取。使用时才解析动作并建立 GPU 资源。

## 联机地图

在仓库根目录运行 `node tools/garden/chart.mjs`，需要安装项目依赖和 FFmpeg。脚本使用与漫游相同的地形高度、树木种子和生成规则，生成 `src/assets/garden/chart.webp`。建筑、道路和玩家轨迹由浏览器叠加。
