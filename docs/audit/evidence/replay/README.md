# 隔离复测

这是本次多轮采集的合并复测入口，未单独重跑合并版。原始结果见上级目录。仅在全新隔离副本中使用。副本需保留原目录关系、已安装的 Astro 依赖与已构建的 /Zoey-site/ 产物。排除私有环境和本地配置。需要本机 Chrome、可解析 playwright 的 Node 24、Python 3。

把 run.cjs、baseline.cjs、more.cjs、bench.cjs、scan.cjs 复制到副本根，将 serve.mjs 放入副本 astro-site。新建 out、reports/evidence 目录，cache.mjs 放到 out。仅使用模拟数据，确保本地端口 4891、4892 空闲。

    python -c "import wave; f=wave.open('out/silence.wav','wb'); f.setparams((1,2,8000,0,'NONE','')); f.writeframes(bytes(480000)); f.close()"
    node run.cjs baseline.cjs
    node run.cjs more.cjs
    node out/cache.mjs
    node bench.cjs

打开 out 内 JSON 核实 fail、errors 和截图。more 会补采笔记右侧标签、搜索和管理端模拟身份。bench 固定读取当前笔记源码行号，后续改动需复核提取范围。scan.cjs 另需副本根 files.json 为跟踪文件相对路径的数组，可取 inventory.json 的 inventory 各行第一个元素。其依赖为 Astro 安装树中的 PostCSS 与 Babel parser。
