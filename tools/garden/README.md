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
- 地形、村落、花草、云、水面和漫游控制见 src/world。庭院窗口与全屏共用相机和画布。全屏 4K 模式最高 3840 × 2160（宽高比变化时按长边和总像素限制），持续超出帧预算时阶梯调整，稳定后回升。悬停在 4K 按钮上可查看实际渲染尺寸。
- 近景保留原树木，外层复用 Blender 简化枝干与叶簇。静态实例按空间分组，镜头移动时更新可见部分。水面逐帧更新波纹，分时刷新反射。实现参考 [云溪古镇](https://github.com/longgnc/webgl-town-showcase/blob/ab6aacd45aeae5a27605b14a886b30e48a04ae76/云溪古镇/town.js) 和 [Petalwake](https://github.com/jjcm/petalwake/tree/25443cef0eba802052d9ef24c94ba3c4157b6f2e/src)。
- 软件渲染器下首页按主题循环播放 preview-day.mp4 或 preview-night.mp4，均由庭院实景录制，点击后按需启动低负载漫游。缺少 WebGL 2 时只能预览。关闭动态效果时使用静态画面。
- 拖动环视，滚轮缩放，WASD 移动，E 加速，C 切换角色，F 御剑。空格在地面跳跃，空中上升，Shift 下降，离可落脚地面不超过 2.5 米时按 F 落地。手机可用屏幕按钮。Esc 返回首页。
- 远处树冠使用带透明裁切的叶簇，村落使用复用建筑部件。主书房有内景，远景建筑没有完整室内。地形可活动范围约为 693 × 693 米，面积 480,500 平方米，为原来的 5 倍。最高飞行高度为世界坐标 218 米。游览菜单可到达八个地面位置和两个空中视角。atlas.js 中的街道和分区数据决定地形、建筑、步行和御剑避障。瀑布为曲面流水和喷溅特效，没有流体物理模拟。

## 角色资源

运行版 `public/assets/avatars/riko.glb` 和 `public/assets/avatars/keqing.glb` 需要与站点一起部署。它们和原始素材包不放在 Git 仓库中。可从已有站点的 dist/assets/avatars 复制两个文件，或用本地原始素材重建。缺少模型时，角色网格测试会跳过，不能据此验收漫游。

将 Riko 1.3 与刻晴 2 的模型、贴图和 FBX 动作分别按 Unity 的 Assets 目录结构放到仓库旁的 avatar-source/riko 和 avatar-source/keqing 下。只需要 Riko 包的 Assets/Suriyun/Animations、Assets/Suriyun/Riko 和刻晴包的 Assets/keqing。无需运行 Unity 脚本。

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/garden/sample_motion.py -- ../avatar-source/riko/Assets/Suriyun ../avatar-source/actions.json
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/garden/avatars.py -- ../avatar-source public/assets/avatars
node --test tests/world.test.mjs
```

sample_motion.py 从 Riko 的 18 组动作提取骨骼姿态。avatars.py 根据各自绑定姿势重定向到两套骨架。src/world 下的 traveller.js 负责动作混合，wardrobe.js 模拟衣发惯性，blades.js 生成铃月和霆霓，wake.js 用固定容量的轨迹采样和实例化花瓣实现双侧尾迹。
