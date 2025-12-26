import {
  RenderingEngine,
  Enums,
  volumeLoader,
  setVolumesForViewports,
  cache,
  init as csRenderInit,
  eventTarget,
  EVENTS,
} from '@cornerstonejs/core';

import {
  addTool,
  ToolGroupManager,
  Enums as ToolEnums,
  segmentation,
  init as csToolsInit,
  TrackballRotateTool,
  PanTool,
  ZoomTool,
} from '@cornerstonejs/tools';

import dicomImageLoader from '@cornerstonejs/dicom-image-loader';
import { init as initNiftiVolumeLoader } from '@cornerstonejs/nifti-volume-loader';
import {
  PolySeg,
  registerPolySegType,
  Enums as PolySegEnums,
} from '@cornerstonejs/polymorphic-segmentation';
import { setWasmPath } from '@icr/polyseg-wasm';
import { SurfaceRenderer } from './surfaceRenderer.js';

const { ViewportType, Events } = Enums;
const { MouseBindings } = ToolEnums;

// Global variables
let renderingEngine;
let volumeId;
let segmentationVolumeId;
let segmentationRepresentationUID;
let surfaceRenderer;
const toolGroupId = 'TOOL_GROUP_ID';
const renderingEngineId = 'RENDERING_ENGINE_ID';
const viewportIds = ['viewport1', 'viewport2', 'viewport3'];

// Initialize the application
async function init() {
  try {
    showProgress('Initializing Cornerstone3D...', 0);

    // Set WASM path for polyseg
    setWasmPath('https://unpkg.com/@icr/polyseg-wasm@0.4.0/dist/');

    // Initialize Cornerstone libraries
    await csRenderInit();
    await csToolsInit();

    // Initialize DICOM Image Loader
    dicomImageLoader.external.cornerstone = {
      RenderingEngine,
      cache,
    };
    dicomImageLoader.external.dicomParser = window.dicomParser;

    await initNiftiVolumeLoader();

    // Register polyseg surface type
    registerPolySegType();

    // Add tools
    addTool(TrackballRotateTool);
    addTool(PanTool);
    addTool(ZoomTool);

    // Initialize surface renderer
    surfaceRenderer = new SurfaceRenderer();
    surfaceRenderer.setProgressCallback(showProgress);

    setupEventListeners();
    setupRenderingEngine();

    hideProgress();
    console.log('Initialization complete');
  } catch (error) {
    console.error('Initialization failed:', error);
    hideProgress();
    alert('Initialization failed: ' + error.message);
  }
}

// Setup rendering engine and viewports
function setupRenderingEngine() {
  renderingEngine = new RenderingEngine(renderingEngineId);

  const viewportInputs = [
    {
      viewportId: viewportIds[0],
      type: ViewportType.ORTHOGRAPHIC,
      element: document.getElementById('viewport1'),
      defaultOptions: {
        orientation: Enums.OrientationAxis.AXIAL,
        background: [0, 0, 0],
      },
    },
    {
      viewportId: viewportIds[1],
      type: ViewportType.ORTHOGRAPHIC,
      element: document.getElementById('viewport2'),
      defaultOptions: {
        orientation: Enums.OrientationAxis.SAGITTAL,
        background: [0, 0, 0],
      },
    },
    {
      viewportId: viewportIds[2],
      type: ViewportType.VOLUME_3D,
      element: document.getElementById('viewport3'),
      defaultOptions: {
        background: [0, 0, 0],
      },
    },
  ];

  renderingEngine.setViewports(viewportInputs);

  // Setup tool group
  setupToolGroup();
}

// Setup tool group for interaction
function setupToolGroup() {
  let toolGroup = ToolGroupManager.getToolGroup(toolGroupId);

  if (!toolGroup) {
    toolGroup = ToolGroupManager.createToolGroup(toolGroupId);
  }

  if (!toolGroup) {
    console.error('Failed to create tool group');
    return;
  }

  // Add tools to tool group
  toolGroup.addTool(TrackballRotateTool.toolName);
  toolGroup.addTool(PanTool.toolName);
  toolGroup.addTool(ZoomTool.toolName);

  // Set tools active
  toolGroup.setToolActive(TrackballRotateTool.toolName, {
    bindings: [{ mouseButton: MouseBindings.Primary }],
  });
  toolGroup.setToolActive(PanTool.toolName, {
    bindings: [{ mouseButton: MouseBindings.Auxiliary }],
  });
  toolGroup.setToolActive(ZoomTool.toolName, {
    bindings: [{ mouseButton: MouseBindings.Secondary }],
  });

  // Add viewports to tool group
  toolGroup.addViewport(viewportIds[0], renderingEngineId);
  toolGroup.addViewport(viewportIds[1], renderingEngineId);
  toolGroup.addViewport(viewportIds[2], renderingEngineId);
}

// Setup event listeners
function setupEventListeners() {
  document.getElementById('niftiFile').addEventListener('change', handleNiftiFile);
  document.getElementById('dicomFiles').addEventListener('change', handleDicomFiles);
  document.getElementById('segmentationFile').addEventListener('change', handleSegmentationFile);
  document.getElementById('convertToSurface').addEventListener('click', convertToSurface);
  document.getElementById('toggleVisibility').addEventListener('click', toggleVisibility);
  document.getElementById('resetCamera').addEventListener('click', resetCamera);
  document.getElementById('clearAll').addEventListener('click', clearAll);
}

// Handle NII file upload
async function handleNiftiFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    showProgress('Loading NII file...', 0);

    // Create object URL for the file
    const fileUrl = URL.createObjectURL(file);
    volumeId = 'nifti:' + fileUrl;

    // Load the volume
    const volume = await volumeLoader.createAndCacheVolume(volumeId, {
      imageIds: [fileUrl],
    });

    showProgress('Loading volume data...', 50);

    // Load the volume data
    await volume.load();

    showProgress('Rendering volume...', 80);

    // Set volumes for viewports
    await setVolumesForViewports(
      renderingEngine,
      [{ volumeId }],
      [viewportIds[0], viewportIds[1]]
    );

    // For 3D viewport
    const viewport3D = renderingEngine.getViewport(viewportIds[2]);
    await viewport3D.setVolumes([{ volumeId }]);

    // Render all viewports
    renderingEngine.renderViewports(viewportIds);

    hideProgress();
    console.log('NII file loaded successfully');
  } catch (error) {
    console.error('Failed to load NII file:', error);
    hideProgress();
    alert('Failed to load NII file: ' + error.message);
  }
}

// Handle DICOM files upload
async function handleDicomFiles(event) {
  const files = event.target.files;
  if (!files || files.length === 0) return;

  try {
    showProgress('Loading DICOM files...', 0);

    // Create image IDs from files
    const imageIds = [];
    for (let i = 0; i < files.length; i++) {
      const fileUrl = URL.createObjectURL(files[i]);
      imageIds.push('dicomfile:' + fileUrl);
    }

    volumeId = 'dicomVolume:' + Date.now();

    showProgress('Creating volume...', 30);

    // Create and cache volume
    const volume = await volumeLoader.createAndCacheVolume(volumeId, {
      imageIds,
    });

    showProgress('Loading volume data...', 50);

    // Load the volume
    await volume.load();

    showProgress('Rendering volume...', 80);

    // Set volumes for viewports
    await setVolumesForViewports(
      renderingEngine,
      [{ volumeId }],
      [viewportIds[0], viewportIds[1]]
    );

    // For 3D viewport
    const viewport3D = renderingEngine.getViewport(viewportIds[2]);
    await viewport3D.setVolumes([{ volumeId }]);

    // Render all viewports
    renderingEngine.renderViewports(viewportIds);

    hideProgress();
    console.log('DICOM files loaded successfully');
  } catch (error) {
    console.error('Failed to load DICOM files:', error);
    hideProgress();
    alert('Failed to load DICOM files: ' + error.message);
  }
}

// Handle segmentation file upload
async function handleSegmentationFile(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    showProgress('Loading segmentation file...', 0);

    // Create object URL for the file
    const fileUrl = URL.createObjectURL(file);
    segmentationVolumeId = 'nifti:segmentation:' + fileUrl;

    // Load the segmentation volume
    const segVolume = await volumeLoader.createAndCacheVolume(segmentationVolumeId, {
      imageIds: [fileUrl],
    });

    showProgress('Loading segmentation data...', 50);

    await segVolume.load();

    showProgress('Adding segmentation...', 80);

    // Add segmentation to state
    await segmentation.addSegmentations([
      {
        segmentationId: segmentationVolumeId,
        representation: {
          type: segmentation.Enums.SegmentationRepresentations.Labelmap,
          data: {
            volumeId: segmentationVolumeId,
          },
        },
      },
    ]);

    // Add representation to viewports
    const segmentationRepresentationUIDs = await segmentation.addSegmentationRepresentations(
      toolGroupId,
      [
        {
          segmentationId: segmentationVolumeId,
          type: segmentation.Enums.SegmentationRepresentations.Labelmap,
        },
      ]
    );

    segmentationRepresentationUID = segmentationRepresentationUIDs[0];

    // Update segment selector
    updateSegmentSelector(segVolume);

    renderingEngine.renderViewports(viewportIds);

    hideProgress();
    console.log('Segmentation loaded successfully');
  } catch (error) {
    console.error('Failed to load segmentation:', error);
    hideProgress();
    alert('Failed to load segmentation: ' + error.message);
  }
}

// Convert labelmap to surface
async function convertToSurface() {
  if (!segmentationVolumeId) {
    alert('Please load a segmentation file first');
    return;
  }

  try {
    showProgress('Converting to 3D surface...', 0);

    const segVolume = cache.getVolume(segmentationVolumeId);
    if (!segVolume) {
      throw new Error('Segmentation volume not found in cache');
    }

    // Use surface renderer to convert labelmap to surfaces
    const surfaces = await surfaceRenderer.convertLabelmapToSurfaces(
      segmentationVolumeId,
      {
        smoothIterations: 15,
        decimation: 0.8,
      }
    );

    if (surfaces.length === 0) {
      throw new Error('No surfaces were generated');
    }

    showProgress('Adding surfaces to viewport...', 95);

    // Remove existing surface representation if any
    const existingRepresentations = segmentation.state.getSegmentationRepresentations(
      toolGroupId
    );

    for (const rep of existingRepresentations) {
      if (rep.type === segmentation.Enums.SegmentationRepresentations.Surface) {
        await segmentation.removeSegmentationsFromToolGroup(toolGroupId, [rep.segmentationId]);
      }
    }

    // Add new surface representation
    const surfaceSegmentationId = `${segmentationVolumeId}_surface`;

    await segmentation.addSegmentations([
      {
        segmentationId: surfaceSegmentationId,
        representation: {
          type: segmentation.Enums.SegmentationRepresentations.Surface,
          data: {
            surfaces: surfaces.map(s => ({
              id: s.id,
              data: s.data,
              color: [s.color.r, s.color.g, s.color.b, s.color.a],
            })),
          },
        },
      },
    ]);

    // Add representation to 3D viewport only
    const surfaceRepUIDs = await segmentation.addSegmentationRepresentations(
      toolGroupId,
      [
        {
          segmentationId: surfaceSegmentationId,
          type: segmentation.Enums.SegmentationRepresentations.Surface,
        },
      ],
      [viewportIds[2]]
    );

    console.log('Surface representation added:', surfaceRepUIDs);

    // Render viewports
    renderingEngine.render();

    hideProgress();
    console.log(`Surface conversion complete. Generated ${surfaces.length} surfaces.`);
  } catch (error) {
    console.error('Failed to convert to surface:', error);
    hideProgress();
    alert('Failed to convert to surface: ' + error.message);
  }
}

// Get color for segment index
function getSegmentColor(index) {
  const colors = [
    [255, 0, 0],      // Red
    [0, 255, 0],      // Green
    [0, 0, 255],      // Blue
    [255, 255, 0],    // Yellow
    [255, 0, 255],    // Magenta
    [0, 255, 255],    // Cyan
    [255, 128, 0],    // Orange
    [128, 0, 255],    // Purple
    [0, 255, 128],    // Spring green
    [255, 0, 128],    // Rose
    [128, 255, 0],    // Chartreuse
    [0, 128, 255],    // Azure
  ];

  const colorIndex = (index - 1) % colors.length;
  const color = colors[colorIndex];
  return [color[0] / 255, color[1] / 255, color[2] / 255];
}

// Update segment selector dropdown
function updateSegmentSelector(segVolume) {
  const scalarData = segVolume.getScalarData();
  const uniqueSegments = new Set();

  for (let i = 0; i < scalarData.length; i++) {
    if (scalarData[i] > 0) {
      uniqueSegments.add(scalarData[i]);
    }
  }

  const select = document.getElementById('segmentSelect');
  select.innerHTML = '<option value="0">All Segments</option>';

  Array.from(uniqueSegments).sort((a, b) => a - b).forEach(segment => {
    const option = document.createElement('option');
    option.value = segment;
    option.textContent = `Segment ${segment}`;
    select.appendChild(option);
  });
}

// Toggle visibility
function toggleVisibility() {
  if (!segmentationRepresentationUID) {
    alert('No segmentation loaded');
    return;
  }

  try {
    const config = segmentation.config.getSegmentationRepresentationSpecificConfig(
      toolGroupId,
      segmentationRepresentationUID
    );

    const newVisibility = !config.visible;

    segmentation.config.setSegmentationRepresentationSpecificConfig(
      toolGroupId,
      segmentationRepresentationUID,
      {
        visible: newVisibility,
      }
    );

    renderingEngine.render();
  } catch (error) {
    console.error('Failed to toggle visibility:', error);
  }
}

// Reset camera
function resetCamera() {
  viewportIds.forEach(viewportId => {
    const viewport = renderingEngine.getViewport(viewportId);
    if (viewport) {
      viewport.resetCamera();
    }
  });

  renderingEngine.render();
}

// Clear all
function clearAll() {
  // Clear cache
  cache.purgeCache();

  // Clear global variables
  volumeId = null;
  segmentationVolumeId = null;
  segmentationRepresentationUID = null;

  // Reset file inputs
  document.getElementById('niftiFile').value = '';
  document.getElementById('dicomFiles').value = '';
  document.getElementById('segmentationFile').value = '';

  // Reset segment selector
  document.getElementById('segmentSelect').innerHTML = '<option value="0">All Segments</option>';

  // Re-setup rendering engine
  if (renderingEngine) {
    renderingEngine.destroy();
  }

  setupRenderingEngine();

  console.log('All data cleared');
}

// Show progress indicator
function showProgress(message, percent) {
  const progress = document.getElementById('progress');
  const progressFill = document.getElementById('progressFill');
  const progressText = document.getElementById('progressText');

  progress.classList.add('show');
  progressFill.style.width = percent + '%';
  progressText.textContent = message + ' ' + Math.round(percent) + '%';
}

// Hide progress indicator
function hideProgress() {
  const progress = document.getElementById('progress');
  progress.classList.remove('show');
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
