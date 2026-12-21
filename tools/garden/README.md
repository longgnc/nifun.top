# 庭院书房实时场景

源文件以米为单位。Blender 5.3 背景任务在仓库根目录执行下列命令，输出到 src/assets/garden 和仓库相邻的 output/NifunGarden 目录。材质生成依赖 NumPy 和 Pillow。正常网页构建只需要 npm ci 和 npm run build。

```sh
python tools/garden/grain.py
python tools/garden/bark.py
blender -b --factory-startup --python tools/garden/study.py
blender -b --factory-startup --python tools/garden/maple.py
blender -b --factory-startup --python tools/garden/tree_lod.py
blender -b --factory-startup --python tools/garden/traveller.py
node --test tests/world.test.mjs tests/garden.test.mjs tests/interactive-modules.test.cjs
```

- 书房为分材质的实体网格。树干有连续环线，枝梢的 tips 数据以米为单位导出给 Three.js 生成冠层。树皮、木纹、石纹为程序生成的 4096 像素平铺纹理。
- 林听晚以用户提供的人物卡为造型参考，面部由曲面、局部解剖特征和顶点色构建。silk.png 为生成的服饰与头发参考图集，随角色 GLB 内嵌。面部没有图像采样。人物的行走、踏剑和落地是程序动画。衣发使用带惯性的分层顶点动画，不包含逐根毛发、织物碰撞解算或面部捕捉。
- 地形、村落、花草、云、水面和漫游控制见 src/world。庭院窗口与全屏共用相机和画布。全屏 4K 模式最高 3840 × 2160（宽高比变化时按长边和总像素限制），持续超出帧预算时阶梯调整，稳定后回升。悬停在 4K 按钮上可查看实际渲染尺寸。
- 近景保留原树木，外层复用 Blender 简化枝干与叶簇。静态实例按空间分组，镜头移动时更新可见部分。水面逐帧更新波纹，分时刷新反射。实现参考 [云溪古镇](https://github.com/longgnc/webgl-town-showcase/blob/ab6aacd45aeae5a27605b14a886b30e48a04ae76/云溪古镇/town.js) 和 [Petalwake](https://github.com/jjcm/petalwake/tree/25443cef0eba802052d9ef24c94ba3c4157b6f2e/src)。
- 软件渲染器下首页按主题循环播放 preview-day.mp4 或 preview-night.mp4，均由庭院实景录制，点击后按需启动低负载漫游。缺少 WebGL 2 时只能预览。关闭动态效果时使用静态画面。
- 拖动环视，滚轮缩放，WASD 移动，E 加速，F 御剑。空格上升，Shift 下降，离可落脚地面不超过 2.5 米时按 F 落地。手机可用屏幕按钮。Esc 返回首页。
- 远处树冠使用带透明裁切的叶簇，村落使用复用建筑部件。主书房有内景，远景建筑没有完整室内。地形可活动范围为 310 × 310 米，边缘以山岭围合。
