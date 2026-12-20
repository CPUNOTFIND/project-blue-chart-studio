# 蔚蓝计划 · 写谱器

[下载 Windows 独立版](https://github.com/CPUNOTFIND/project-blue-chart-studio/releases/latest) · [操作说明](chart-studio/README.md)

下载 Release 附件中以 project-blue-chart-studio-v 开头的 ZIP，完整解压后双击「打开写谱器.cmd」。首次安装后默认从本仓库检查新版本，校验成功后下次启动切换。工程可离线编辑，建议定期保存 .bluechart 备份。

## 本地开发

在 Windows 上安装 Node.js 24 和 Python 3。运行 `npm start` 打开本地服务，`npm test` 验证导出和判定，`npm run build` 构建独立版和更新清单。game 和 assets 目录供编辑器内的舞台预览及示例曲使用。
