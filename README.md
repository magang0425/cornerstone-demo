# Cornerstone3D VR Rendering Demo

基于 Cornerstone3D 的 NII 和 DICOM 文件体渲染（Volume Rendering）演示项目。支持医学影像的 3D 可视化和分割标签图的表面渲染。

## 功能特性

- ✅ **NII 文件加载**: 支持加载 .nii 和 .nii.gz 格式的医学影像文件
- ✅ **DICOM 文件加载**: 支持加载 DICOM 系列影像
- ✅ **多平面重建 (MPR)**: 同时显示轴位、矢状位和冠状位切面
- ✅ **3D 体渲染**: 支持体数据的三维可视化
- ✅ **分割标签图渲染**: 支持加载和显示分割结果
- ✅ **表面重建**: 将标签图转换为 3D 表面模型（使用 WASM 加速）
- ✅ **交互控制**: 支持旋转、平移、缩放等交互操作

## 技术栈

- **Cornerstone3D** v4.15.1 - 医学影像渲染引擎
- **@cornerstonejs/tools** - 交互工具库
- **@cornerstonejs/polymorphic-segmentation** - 分割处理库
- **@icr/polyseg-wasm** - WASM 加速的表面重建
- **Vite** - 现代化构建工具

## 安装

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build
```

## 使用方法

### 1. 加载医学影像

**加载 NII 文件:**
- 点击 "Load NII File" 按钮
- 选择 .nii 或 .nii.gz 文件
- 等待加载完成，影像将显示在轴位和矢状位视图中

**加载 DICOM 文件:**
- 点击 "Load DICOM Files" 按钮
- 选择一个或多个 .dcm 文件（支持多选）
- 等待加载完成，影像将显示在多个视图中

### 2. 加载分割标签图

- 点击 "Load Segmentation" 按钮
- 选择分割标签图文件（.nii 或 .nii.gz）
- 分割结果将以彩色覆盖层显示在 2D 视图上

### 3. 转换为 3D 表面

- 加载分割标签图后，点击 "Convert to 3D Surface" 按钮
- 等待表面重建完成（使用 WASM 加速）
- 3D 表面模型将显示在右侧的 3D 视图中

### 4. 交互控制

**2D 视图 (轴位/矢状位):**
- 鼠标左键: 窗宽窗位调整
- 鼠标中键: 平移
- 鼠标右键: 缩放

**3D 视图:**
- 鼠标左键: 旋转（Trackball）
- 鼠标中键: 平移
- 鼠标右键: 缩放

### 5. 其他功能

- **Toggle Visibility**: 切换分割图层的显示/隐藏
- **Reset Camera**: 重置相机视角
- **Clear All**: 清除所有加载的数据

## 项目结构

```
cornerstone-demo/
├── src/
│   ├── main.js              # 主应用逻辑
│   └── surfaceRenderer.js   # 表面渲染工具类
├── index.html               # HTML 模板
├── vite.config.js           # Vite 配置
├── package.json             # 项目配置
└── README.md               # 项目说明
```

## 核心实现

### 表面渲染流程

1. **加载分割标签图**: 使用 `volumeLoader` 加载 NII 格式的分割数据
2. **提取分割片段**: 识别标签图中的所有唯一标签值
3. **WASM 表面重建**: 使用 `@icr/polyseg-wasm` 对每个标签生成三角网格
4. **渲染到 3D 视图**: 将生成的表面添加到 3D viewport 中

### 关键代码片段

```javascript
// 初始化 WASM 路径
setWasmPath('https://unpkg.com/@icr/polyseg-wasm@0.4.0/dist/');

// 注册 PolySeg 类型
registerPolySegType();

// 转换标签图为表面
const surfaces = await surfaceRenderer.convertLabelmapToSurfaces(
  segmentationVolumeId,
  {
    smoothIterations: 15,
    decimation: 0.8,
  }
);
```

## 参考资料

本项目参考了 Cornerstone3D 的官方示例：
- [PolySegWasmVolumeLabelmapToSurface](https://github.com/cornerstonejs/cornerstone3D/blob/main/packages/polymorphic-segmentation/examples/PolySegWasmVolumeLabelmapToSurface/index.ts)

## 常见问题

### Q: 为什么加载 NII 文件失败？
A: 请确保文件格式正确（.nii 或 .nii.gz），并且浏览器支持 File API。

### Q: 表面重建速度慢怎么办？
A: 可以调整 `smoothIterations` 和 `decimation` 参数来平衡质量和速度。

### Q: 如何调整分割颜色？
A: 可以在 `surfaceRenderer.js` 中的 `getSegmentColor` 方法中修改颜色映射。

## License

MIT

## 致谢

- [Cornerstone3D](https://www.cornerstonejs.org/)
- [OHIF](https://ohif.org/)
- [PolySeg WASM](https://github.com/cornerstonejs/polyseg-wasm)
