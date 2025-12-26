import {
  PolySeg,
  Enums as PolySegEnums,
} from '@cornerstonejs/polymorphic-segmentation';
import { cache } from '@cornerstonejs/core';

/**
 * Surface renderer utility for converting labelmap volumes to 3D surfaces
 */
export class SurfaceRenderer {
  constructor() {
    this.surfaces = new Map();
    this.progressCallback = null;
  }

  /**
   * Set progress callback
   */
  setProgressCallback(callback) {
    this.progressCallback = callback;
  }

  /**
   * Report progress
   */
  reportProgress(message, percent) {
    if (this.progressCallback) {
      this.progressCallback(message, percent);
    }
  }

  /**
   * Get unique segment indices from a volume
   */
  getSegmentIndices(volume) {
    const scalarData = volume.getScalarData();
    const uniqueSegments = new Set();

    for (let i = 0; i < scalarData.length; i++) {
      const value = scalarData[i];
      if (value > 0) {
        uniqueSegments.add(value);
      }
    }

    return Array.from(uniqueSegments).sort((a, b) => a - b);
  }

  /**
   * Generate color for a segment index
   */
  getSegmentColor(index, alpha = 1.0) {
    // Predefined color palette for different segments
    const colors = [
      [0, 0, 255],      // Blue - Mandible
      [255, 0, 0],      // Red - Maxilla
      [255, 255, 0],    // Yellow
      [0, 255, 0],      // Green
      [255, 0, 255],    // Magenta
      [0, 255, 255],    // Cyan
      [255, 128, 0],    // Orange
      [128, 0, 255],    // Purple
      [255, 192, 203],  // Pink
      [128, 255, 0],    // Chartreuse
      [0, 128, 255],    // Azure
      [255, 0, 128],    // Rose
      [128, 128, 128],  // Gray
      [192, 192, 192],  // Silver
      [255, 215, 0],    // Gold
    ];

    const colorIndex = (index - 1) % colors.length;
    const color = colors[colorIndex];

    return {
      r: color[0] / 255,
      g: color[1] / 255,
      b: color[2] / 255,
      a: alpha,
    };
  }

  /**
   * Convert labelmap volume to surfaces
   */
  async convertLabelmapToSurfaces(volumeId, options = {}) {
    const {
      segmentIndices = null,
      smoothIterations = 15,
      decimation = 0.8,
      onProgress = null,
    } = options;

    try {
      this.reportProgress('Loading volume data...', 0);

      const volume = cache.getVolume(volumeId);
      if (!volume) {
        throw new Error(`Volume ${volumeId} not found in cache`);
      }

      // Get segment indices to process
      const indices = segmentIndices || this.getSegmentIndices(volume);
      console.log('Processing segments:', indices);

      if (indices.length === 0) {
        throw new Error('No segments found in the volume');
      }

      this.reportProgress('Found ' + indices.length + ' segments', 10);

      const surfaces = [];
      const totalSegments = indices.length;

      // Process each segment
      for (let i = 0; i < totalSegments; i++) {
        const segmentIndex = indices[i];
        const progressPercent = 10 + ((i / totalSegments) * 80);

        this.reportProgress(
          `Generating surface for segment ${segmentIndex} (${i + 1}/${totalSegments})...`,
          progressPercent
        );

        try {
          // Create surface using PolySeg WASM
          const surfaceData = await this.createSurfaceForSegment(
            volume,
            segmentIndex,
            {
              smoothIterations,
              decimation,
            }
          );

          if (surfaceData) {
            const color = this.getSegmentColor(segmentIndex);

            surfaces.push({
              id: `segment-${segmentIndex}`,
              segmentIndex,
              data: surfaceData,
              color,
              visible: true,
              opacity: 0.8,
            });

            this.surfaces.set(segmentIndex, surfaceData);
          }
        } catch (error) {
          console.warn(`Failed to create surface for segment ${segmentIndex}:`, error);
          // Continue with other segments
        }
      }

      this.reportProgress('Surface generation complete', 100);

      return surfaces;
    } catch (error) {
      console.error('Failed to convert labelmap to surfaces:', error);
      throw error;
    }
  }

  /**
   * Create surface for a single segment
   */
  async createSurfaceForSegment(volume, segmentIndex, options = {}) {
    const {
      smoothIterations = 15,
      decimation = 0.8,
    } = options;

    try {
      // Get volume data
      const scalarData = volume.getScalarData();
      const dimensions = volume.dimensions;
      const spacing = volume.spacing;
      const origin = volume.origin;

      // Create binary mask for this segment
      const segmentMask = new Uint8Array(scalarData.length);
      for (let i = 0; i < scalarData.length; i++) {
        segmentMask[i] = scalarData[i] === segmentIndex ? 1 : 0;
      }

      // Use PolySeg to create surface
      const surface = await PolySeg.createSurfaceFromLabelmap({
        data: segmentMask,
        dimensions,
        spacing,
        origin,
        smoothIterations,
        decimation,
      });

      return surface;
    } catch (error) {
      console.error(`Error creating surface for segment ${segmentIndex}:`, error);
      throw error;
    }
  }

  /**
   * Get surface data for a segment
   */
  getSurface(segmentIndex) {
    return this.surfaces.get(segmentIndex);
  }

  /**
   * Clear all surfaces
   */
  clear() {
    this.surfaces.clear();
  }

  /**
   * Get statistics about surfaces
   */
  getStatistics() {
    return {
      totalSurfaces: this.surfaces.size,
      segmentIndices: Array.from(this.surfaces.keys()),
    };
  }
}

export default SurfaceRenderer;
