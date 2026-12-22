# 云阙浮岛和舞道大会

从「游览」选择「舞道大会」到广场，选择「云阙远眺」从南侧靠近山门。徒步进场后 H 加入就近的队伍，再按 H 或主动移动退阵。B 切换雁行、扇面和双列，当前浏览器按玩家 ID 记忆。移动端使用画面按钮。手动环视和滚轮缩放会接管当前的 Showtime 镜头。系统要求减少动态效果时停用自动运镜。

## 资源再生成

1. 在隔离的 Unity 2022.3 项目中把参考 Humanoid 模型及其导入设置放在 Assets/Rig.fbx，把两辑动画按节目单次序分别命名为 A01 到 A10、B01 到 B12，放在 Assets 根目录。将 DanceBake.cs 放入 Assets/Editor，在工程根目录执行 Unity 批处理入口 DanceBake.Export，得到 Baked 文件夹。原始资产和完整音源留在本地。
2. 在仓库根目录按顺序运行下列命令。会重写节目单和演出片段，需使用有权使用的音源，并预先备份自己的改动。第一步对齐演示视频中的十段音轨，并按其余十二段动作节拍合成伴奏。第二步替换其中三首并重新分析动作与音乐重音。演出使用视频覆盖部分，二进制动作包保留全时长的身体动作，按 30 Hz 采样 19 个关节的旋转、髋部位移和跳跃高度。没有单独的手指动捕。
3. Blender 工程以广场中心为原点，单位米。cliff.py 保存高精度母版后单独为实时版减面，导出 Cloudroot 和 Crag01 至 Crag32。替换 public/assets/festival/Cloudroot.glb 后在浏览器检查。动态材质、轨道、云带、楼阁和铺装由 Three.js 在运行时生成。

```sh
python tools/festival/pack.py /path/to/Baked /path/to/6_ATgrKm2B_sd.mp4
python tools/festival/cues.py /path/to/Downloads
blender -b --factory-startup -P tools/festival/cliff.py -- /path/to/output
node --test tests/festival.test.mjs tests/world.test.mjs server/world.test.mjs
```

节目单的 B02、B09、B11 分别使用爱给网零二舞 KAIZ Remix、INTERNET YAMERO 和 Fly Project 的 Toca Toca 条目。B08 使用提供的 YOASOBI《Idol》英文人声版片段。其余 B 组舞段标有「编配伴奏」。换曲时保持节目长度一致，并更新 cues.js 的高光时间与音源标志。动作与音乐使用联机服务器的公共时钟，队形偏好只影响本人看到的队伍排布。
