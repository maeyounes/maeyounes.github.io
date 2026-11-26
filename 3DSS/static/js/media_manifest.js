window.MEDIA = {
 "videos": {
  "armadillo_sweep": {
   "src": "static/media/hero/armadillo_sweep.mp4",
   "poster": "static/media/hero/armadillo_sweep_poster.jpg",
   "width": 688,
   "height": 688,
   "fps": 25,
   "frames": 200,
   "bytes": 1101171,
   "title": "Armadillo, One Model, Four Channels",
   "tiles": [
    {
     "key": "sweep",
     "label": "3DSS (Ours)",
     "role": "ours",
     "x": 0,
     "y": 0,
     "w": 688,
     "h": 688
    }
   ],
   "default_pair": [],
   "extra": {
    "schedule": [
     {
      "start": 0,
      "end": 30,
      "label": "PBR Rendering"
     },
     {
      "start": 30,
      "end": 50,
      "from": "PBR Rendering",
      "to": "Albedo",
      "switch_at": 40
     },
     {
      "start": 50,
      "end": 80,
      "label": "Albedo"
     },
     {
      "start": 80,
      "end": 100,
      "from": "Albedo",
      "to": "Normals",
      "switch_at": 90
     },
     {
      "start": 100,
      "end": 130,
      "label": "Normals"
     },
     {
      "start": 130,
      "end": 150,
      "from": "Normals",
      "to": "Depth",
      "switch_at": 140
     },
     {
      "start": 150,
      "end": 180,
      "label": "Depth"
     },
     {
      "start": 180,
      "end": 200,
      "from": "Depth",
      "to": "PBR Rendering",
      "switch_at": 190
     }
    ],
    "channels": [
     "PBR Rendering",
     "Albedo",
     "Normals",
     "Depth"
    ]
   }
  },
  "armadillo_decomp": {
   "src": "static/media/decomp/armadillo_decomp.mp4",
   "poster": "static/media/decomp/armadillo_decomp_poster.jpg",
   "width": 2752,
   "height": 688,
   "fps": 25,
   "frames": 200,
   "bytes": 3903833,
   "title": "Armadillo, 3DSS Intrinsic Decomposition",
   "tiles": [
    {
     "key": "nvs",
     "label": "PBR Rendering",
     "role": "channel",
     "x": 0,
     "y": 0,
     "w": 688,
     "h": 688
    },
    {
     "key": "albedo",
     "label": "Albedo",
     "role": "channel",
     "x": 688,
     "y": 0,
     "w": 688,
     "h": 688
    },
    {
     "key": "normal",
     "label": "Normals",
     "role": "channel",
     "x": 1376,
     "y": 0,
     "w": 688,
     "h": 688
    },
    {
     "key": "depth",
     "label": "Depth",
     "role": "channel",
     "x": 2064,
     "y": 0,
     "w": 688,
     "h": 688
    }
   ],
   "default_pair": [
    "nvs",
    "albedo"
   ],
   "extra": {
    "images": [
     "decomp_env_pano"
    ]
   }
  },
  "armadillo_nvs": {
   "src": "static/media/nvs/armadillo_nvs.mp4",
   "poster": "static/media/nvs/armadillo_nvs_poster.jpg",
   "width": 2752,
   "height": 688,
   "fps": 25,
   "frames": 200,
   "bytes": 3755674,
   "title": "Armadillo, Novel View Synthesis",
   "tiles": [
    {
     "key": "gt",
     "label": "Ground Truth",
     "role": "gt",
     "x": 0,
     "y": 0,
     "w": 688,
     "h": 688
    },
    {
     "key": "3dss",
     "label": "3DSS (Ours)",
     "role": "ours",
     "x": 688,
     "y": 0,
     "w": 688,
     "h": 688
    },
    {
     "key": "irgs",
     "label": "IRGS",
     "role": "baseline",
     "x": 1376,
     "y": 0,
     "w": 688,
     "h": 688
    },
    {
     "key": "nvdiffrecmc",
     "label": "NVDiffRecMC",
     "role": "baseline",
     "x": 2064,
     "y": 0,
     "w": 688,
     "h": 688
    }
   ],
   "default_pair": [
    "3dss",
    "gt"
   ],
   "extra": {}
  },
  "relight_armadillo_bridge": {
   "src": "static/media/relight/armadillo_bridge.mp4",
   "poster": "static/media/relight/armadillo_bridge_poster.jpg",
   "width": 3200,
   "height": 800,
   "fps": 25,
   "frames": 200,
   "bytes": 7819808,
   "title": "Armadillo Relit: Bridge Environment",
   "tiles": [
    {
     "key": "gt",
     "label": "Ground Truth",
     "role": "gt",
     "x": 0,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "3dss",
     "label": "3DSS (Ours)",
     "role": "ours",
     "x": 800,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "irgs",
     "label": "IRGS",
     "role": "baseline",
     "x": 1600,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "nvdiffrecmc",
     "label": "NVDiffRecMC",
     "role": "baseline",
     "x": 2400,
     "y": 0,
     "w": 800,
     "h": 800
    }
   ],
   "default_pair": [
    "3dss",
    "gt"
   ],
   "extra": {
    "scene": "armadillo",
    "env": "bridge",
    "env_pano": "static/media/relight/env_bridge.webp"
   }
  },
  "relight_armadillo_fireplace": {
   "src": "static/media/relight/armadillo_fireplace.mp4",
   "poster": "static/media/relight/armadillo_fireplace_poster.jpg",
   "width": 3200,
   "height": 800,
   "fps": 25,
   "frames": 200,
   "bytes": 6736032,
   "title": "Armadillo Relit: Fireplace Environment",
   "tiles": [
    {
     "key": "gt",
     "label": "Ground Truth",
     "role": "gt",
     "x": 0,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "3dss",
     "label": "3DSS (Ours)",
     "role": "ours",
     "x": 800,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "irgs",
     "label": "IRGS",
     "role": "baseline",
     "x": 1600,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "nvdiffrecmc",
     "label": "NVDiffRecMC",
     "role": "baseline",
     "x": 2400,
     "y": 0,
     "w": 800,
     "h": 800
    }
   ],
   "default_pair": [
    "3dss",
    "gt"
   ],
   "extra": {
    "scene": "armadillo",
    "env": "fireplace",
    "env_pano": "static/media/relight/env_fireplace.webp"
   }
  },
  "relight_ficus_forest": {
   "src": "static/media/relight/ficus_forest.mp4",
   "poster": "static/media/relight/ficus_forest_poster.jpg",
   "width": 3200,
   "height": 800,
   "fps": 25,
   "frames": 200,
   "bytes": 8358095,
   "title": "Ficus Relit: Forest Environment",
   "tiles": [
    {
     "key": "gt",
     "label": "Ground Truth",
     "role": "gt",
     "x": 0,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "3dss",
     "label": "3DSS (Ours)",
     "role": "ours",
     "x": 800,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "irgs",
     "label": "IRGS",
     "role": "baseline",
     "x": 1600,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "nvdiffrecmc",
     "label": "NVDiffRecMC",
     "role": "baseline",
     "x": 2400,
     "y": 0,
     "w": 800,
     "h": 800
    }
   ],
   "default_pair": [
    "3dss",
    "gt"
   ],
   "extra": {
    "scene": "ficus",
    "env": "forest",
    "env_pano": "static/media/relight/env_forest.webp"
   }
  },
  "relight_ficus_night": {
   "src": "static/media/relight/ficus_night.mp4",
   "poster": "static/media/relight/ficus_night_poster.jpg",
   "width": 3200,
   "height": 800,
   "fps": 25,
   "frames": 200,
   "bytes": 6043357,
   "title": "Ficus Relit: Night Environment",
   "tiles": [
    {
     "key": "gt",
     "label": "Ground Truth",
     "role": "gt",
     "x": 0,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "3dss",
     "label": "3DSS (Ours)",
     "role": "ours",
     "x": 800,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "irgs",
     "label": "IRGS",
     "role": "baseline",
     "x": 1600,
     "y": 0,
     "w": 800,
     "h": 800
    },
    {
     "key": "nvdiffrecmc",
     "label": "NVDiffRecMC",
     "role": "baseline",
     "x": 2400,
     "y": 0,
     "w": 800,
     "h": 800
    }
   ],
   "default_pair": [
    "3dss",
    "gt"
   ],
   "extra": {
    "scene": "ficus",
    "env": "night",
    "env_pano": "static/media/relight/env_night.webp"
   }
  },
  "meshbake_gnome_pipeline": {
   "src": "static/media/meshbake/gnome_pipeline.mp4",
   "poster": "static/media/meshbake/gnome_pipeline_poster.jpg",
   "width": 2880,
   "height": 640,
   "fps": 25,
   "frames": 200,
   "bytes": 9137146,
   "title": "Gnome: From Optimized Surfels to a UV-Textured Mesh",
   "tiles": [
    {
     "key": "surfels",
     "label": "Optimized Surfels",
     "role": "stage",
     "x": 0,
     "y": 0,
     "w": 720,
     "h": 640
    },
    {
     "key": "mesh",
     "label": "Extracted Mesh",
     "role": "stage",
     "x": 720,
     "y": 0,
     "w": 720,
     "h": 640
    },
    {
     "key": "baked",
     "label": "Vertex-Baked Mesh",
     "role": "stage",
     "x": 1440,
     "y": 0,
     "w": 720,
     "h": 640
    },
    {
     "key": "textured",
     "label": "UV-Textured Mesh",
     "role": "stage",
     "x": 2160,
     "y": 0,
     "w": 720,
     "h": 640
    }
   ],
   "default_pair": [
    "surfels",
    "textured"
   ],
   "extra": {
    "object": "gnome"
   }
  },
  "meshbake_gnome_materials": {
   "src": "static/media/meshbake/gnome_materials.mp4",
   "poster": "static/media/meshbake/gnome_materials_poster.jpg",
   "width": 2448,
   "height": 1632,
   "fps": 25,
   "frames": 200,
   "bytes": 6749350,
   "title": "Gnome: Material Transfer From Surfels to Mesh",
   "tiles": [
    {
     "key": "3dss_shaded",
     "label": "3DSS Surfels, PBR (Direct Light)",
     "role": "channel",
     "row": "3dss",
     "col": "shaded",
     "x": 0,
     "y": 0,
     "w": 612,
     "h": 544
    },
    {
     "key": "3dss_albedo",
     "label": "3DSS Surfels, Albedo",
     "role": "channel",
     "row": "3dss",
     "col": "albedo",
     "x": 612,
     "y": 0,
     "w": 612,
     "h": 544
    },
    {
     "key": "3dss_normal",
     "label": "3DSS Surfels, Normals",
     "role": "channel",
     "row": "3dss",
     "col": "normal",
     "x": 1224,
     "y": 0,
     "w": 612,
     "h": 544
    },
    {
     "key": "3dss_roughness",
     "label": "3DSS Surfels, Roughness",
     "role": "channel",
     "row": "3dss",
     "col": "roughness",
     "x": 1836,
     "y": 0,
     "w": 612,
     "h": 544
    },
    {
     "key": "baked_shaded",
     "label": "Vertex-Baked, PBR (Direct Light)",
     "role": "channel",
     "row": "baked",
     "col": "shaded",
     "x": 0,
     "y": 544,
     "w": 612,
     "h": 544
    },
    {
     "key": "baked_albedo",
     "label": "Vertex-Baked, Albedo",
     "role": "channel",
     "row": "baked",
     "col": "albedo",
     "x": 612,
     "y": 544,
     "w": 612,
     "h": 544
    },
    {
     "key": "baked_normal",
     "label": "Vertex-Baked, Normals",
     "role": "channel",
     "row": "baked",
     "col": "normal",
     "x": 1224,
     "y": 544,
     "w": 612,
     "h": 544
    },
    {
     "key": "baked_roughness",
     "label": "Vertex-Baked, Roughness",
     "role": "channel",
     "row": "baked",
     "col": "roughness",
     "x": 1836,
     "y": 544,
     "w": 612,
     "h": 544
    },
    {
     "key": "textured_shaded",
     "label": "UV-Textured, PBR (Direct Light)",
     "role": "channel",
     "row": "textured",
     "col": "shaded",
     "x": 0,
     "y": 1088,
     "w": 612,
     "h": 544
    },
    {
     "key": "textured_albedo",
     "label": "UV-Textured, Albedo",
     "role": "channel",
     "row": "textured",
     "col": "albedo",
     "x": 612,
     "y": 1088,
     "w": 612,
     "h": 544
    },
    {
     "key": "textured_normal",
     "label": "UV-Textured, Normals",
     "role": "channel",
     "row": "textured",
     "col": "normal",
     "x": 1224,
     "y": 1088,
     "w": 612,
     "h": 544
    },
    {
     "key": "textured_roughness",
     "label": "UV-Textured, Roughness",
     "role": "channel",
     "row": "textured",
     "col": "roughness",
     "x": 1836,
     "y": 1088,
     "w": 612,
     "h": 544
    }
   ],
   "default_pair": [
    "3dss_shaded",
    "textured_shaded"
   ],
   "extra": {
    "object": "gnome",
    "grid": {
     "rows": [
      {
       "key": "3dss",
       "label": "3DSS Surfels"
      },
      {
       "key": "baked",
       "label": "Vertex-Baked"
      },
      {
       "key": "textured",
       "label": "UV-Textured"
      }
     ],
     "cols": [
      {
       "key": "shaded",
       "label": "PBR (Direct Light)"
      },
      {
       "key": "albedo",
       "label": "Albedo"
      },
      {
       "key": "normal",
       "label": "Normals"
      },
      {
       "key": "roughness",
       "label": "Roughness"
      }
     ]
    }
   }
  },
  "meshbake_teapot_pipeline": {
   "src": "static/media/meshbake/teapot_pipeline.mp4",
   "poster": "static/media/meshbake/teapot_pipeline_poster.jpg",
   "width": 2496,
   "height": 480,
   "fps": 25,
   "frames": 200,
   "bytes": 6984956,
   "title": "Teapot: From Optimized Surfels to a UV-Textured Mesh",
   "tiles": [
    {
     "key": "surfels",
     "label": "Optimized Surfels",
     "role": "stage",
     "x": 0,
     "y": 0,
     "w": 624,
     "h": 480
    },
    {
     "key": "mesh",
     "label": "Extracted Mesh",
     "role": "stage",
     "x": 624,
     "y": 0,
     "w": 624,
     "h": 480
    },
    {
     "key": "baked",
     "label": "Vertex-Baked Mesh",
     "role": "stage",
     "x": 1248,
     "y": 0,
     "w": 624,
     "h": 480
    },
    {
     "key": "textured",
     "label": "UV-Textured Mesh",
     "role": "stage",
     "x": 1872,
     "y": 0,
     "w": 624,
     "h": 480
    }
   ],
   "default_pair": [
    "surfels",
    "textured"
   ],
   "extra": {
    "object": "teapot"
   }
  },
  "meshbake_teapot_materials": {
   "src": "static/media/meshbake/teapot_materials.mp4",
   "poster": "static/media/meshbake/teapot_materials_poster.jpg",
   "width": 2496,
   "height": 1440,
   "fps": 25,
   "frames": 200,
   "bytes": 9409865,
   "title": "Teapot: Material Transfer From Surfels to Mesh",
   "tiles": [
    {
     "key": "3dss_shaded",
     "label": "3DSS Surfels, PBR (Direct Light)",
     "role": "channel",
     "row": "3dss",
     "col": "shaded",
     "x": 0,
     "y": 0,
     "w": 624,
     "h": 480
    },
    {
     "key": "3dss_albedo",
     "label": "3DSS Surfels, Albedo",
     "role": "channel",
     "row": "3dss",
     "col": "albedo",
     "x": 624,
     "y": 0,
     "w": 624,
     "h": 480
    },
    {
     "key": "3dss_normal",
     "label": "3DSS Surfels, Normals",
     "role": "channel",
     "row": "3dss",
     "col": "normal",
     "x": 1248,
     "y": 0,
     "w": 624,
     "h": 480
    },
    {
     "key": "3dss_roughness",
     "label": "3DSS Surfels, Roughness",
     "role": "channel",
     "row": "3dss",
     "col": "roughness",
     "x": 1872,
     "y": 0,
     "w": 624,
     "h": 480
    },
    {
     "key": "baked_shaded",
     "label": "Vertex-Baked, PBR (Direct Light)",
     "role": "channel",
     "row": "baked",
     "col": "shaded",
     "x": 0,
     "y": 480,
     "w": 624,
     "h": 480
    },
    {
     "key": "baked_albedo",
     "label": "Vertex-Baked, Albedo",
     "role": "channel",
     "row": "baked",
     "col": "albedo",
     "x": 624,
     "y": 480,
     "w": 624,
     "h": 480
    },
    {
     "key": "baked_normal",
     "label": "Vertex-Baked, Normals",
     "role": "channel",
     "row": "baked",
     "col": "normal",
     "x": 1248,
     "y": 480,
     "w": 624,
     "h": 480
    },
    {
     "key": "baked_roughness",
     "label": "Vertex-Baked, Roughness",
     "role": "channel",
     "row": "baked",
     "col": "roughness",
     "x": 1872,
     "y": 480,
     "w": 624,
     "h": 480
    },
    {
     "key": "textured_shaded",
     "label": "UV-Textured, PBR (Direct Light)",
     "role": "channel",
     "row": "textured",
     "col": "shaded",
     "x": 0,
     "y": 960,
     "w": 624,
     "h": 480
    },
    {
     "key": "textured_albedo",
     "label": "UV-Textured, Albedo",
     "role": "channel",
     "row": "textured",
     "col": "albedo",
     "x": 624,
     "y": 960,
     "w": 624,
     "h": 480
    },
    {
     "key": "textured_normal",
     "label": "UV-Textured, Normals",
     "role": "channel",
     "row": "textured",
     "col": "normal",
     "x": 1248,
     "y": 960,
     "w": 624,
     "h": 480
    },
    {
     "key": "textured_roughness",
     "label": "UV-Textured, Roughness",
     "role": "channel",
     "row": "textured",
     "col": "roughness",
     "x": 1872,
     "y": 960,
     "w": 624,
     "h": 480
    }
   ],
   "default_pair": [
    "3dss_shaded",
    "textured_shaded"
   ],
   "extra": {
    "object": "teapot",
    "grid": {
     "rows": [
      {
       "key": "3dss",
       "label": "3DSS Surfels"
      },
      {
       "key": "baked",
       "label": "Vertex-Baked"
      },
      {
       "key": "textured",
       "label": "UV-Textured"
      }
     ],
     "cols": [
      {
       "key": "shaded",
       "label": "PBR (Direct Light)"
      },
      {
       "key": "albedo",
       "label": "Albedo"
      },
      {
       "key": "normal",
       "label": "Normals"
      },
      {
       "key": "roughness",
       "label": "Roughness"
      }
     ]
    }
   }
  },
  "viewer_armadillo": {
   "src": "static/media/viewer/armadillo.mp4",
   "poster": "static/media/viewer/armadillo_poster.jpg",
   "width": 3840,
   "height": 720,
   "fps": 25,
   "frames": 200,
   "bytes": 3157783,
   "title": "Armadillo, Surfels Sampled from a Mesh",
   "tiles": [
    {
     "key": "benchmark",
     "label": "PBR Shading",
     "role": "channel",
     "x": 0,
     "y": 0,
     "w": 1280,
     "h": 720
    },
    {
     "key": "normal",
     "label": "Normals",
     "role": "channel",
     "x": 1280,
     "y": 0,
     "w": 1280,
     "h": 720
    },
    {
     "key": "depth",
     "label": "Depth",
     "role": "channel",
     "x": 2560,
     "y": 0,
     "w": 1280,
     "h": 720
    }
   ],
   "default_pair": [
    "benchmark",
    "normal"
   ],
   "extra": {
    "layout": "1x3",
    "fine_print_removed": true
   }
  },
  "viewer_bunny": {
   "src": "static/media/viewer/bunny.mp4",
   "poster": "static/media/viewer/bunny_poster.jpg",
   "width": 3840,
   "height": 720,
   "fps": 25,
   "frames": 200,
   "bytes": 2411503,
   "title": "Bunny, Surfels Sampled from a Mesh",
   "tiles": [
    {
     "key": "benchmark",
     "label": "PBR Shading",
     "role": "channel",
     "x": 0,
     "y": 0,
     "w": 1280,
     "h": 720
    },
    {
     "key": "normal",
     "label": "Normals",
     "role": "channel",
     "x": 1280,
     "y": 0,
     "w": 1280,
     "h": 720
    },
    {
     "key": "depth",
     "label": "Depth",
     "role": "channel",
     "x": 2560,
     "y": 0,
     "w": 1280,
     "h": 720
    }
   ],
   "default_pair": [
    "benchmark",
    "normal"
   ],
   "extra": {
    "layout": "1x3",
    "fine_print_removed": true
   }
  },
  "viewer_dragon": {
   "src": "static/media/viewer/dragon.mp4",
   "poster": "static/media/viewer/dragon_poster.jpg",
   "width": 3840,
   "height": 720,
   "fps": 25,
   "frames": 200,
   "bytes": 3531362,
   "title": "Dragon, Surfels Sampled from a Mesh",
   "tiles": [
    {
     "key": "benchmark",
     "label": "PBR Shading",
     "role": "channel",
     "x": 0,
     "y": 0,
     "w": 1280,
     "h": 720
    },
    {
     "key": "normal",
     "label": "Normals",
     "role": "channel",
     "x": 1280,
     "y": 0,
     "w": 1280,
     "h": 720
    },
    {
     "key": "depth",
     "label": "Depth",
     "role": "channel",
     "x": 2560,
     "y": 0,
     "w": 1280,
     "h": 720
    }
   ],
   "default_pair": [
    "benchmark",
    "normal"
   ],
   "extra": {
    "layout": "1x3",
    "fine_print_removed": true
   }
  }
 },
 "stills": {
  "teaser": {
   "src": "static/media/figures/teaser.webp",
   "width": 2400,
   "height": 616,
   "bytes": 154926,
   "alt": "Overview of 3DSS. Left, inverse rendering from multi-view images: surfels optimized from a sphere into the Stanford-ORB Gnome, then decomposed into albedo, normal and roughness plus the illumination, and relit. Right, interoperability with meshes: surfels converted into a mesh with baked UV texture maps, and a point cloud sampled from a mesh rendered with normals and PBR shading.",
   "caption": "3D Surface Splatting (3DSS) is a differentiable surface splatting renderer for physically-based inverse rendering. Left: optimizing unstructured surfels jointly recovers geometry, materials, and illumination from multi-view images. Right: the optimized surfels convert into a mesh, into which their materials bake as vertex attributes and UV texture maps (top); conversely, 3DSS renders oriented point clouds sampled from triangle meshes with anti-aliased, physically-based shading (bottom).",
   "bg": "transparent",
   "srcset": [
    {
     "src": "static/media/figures/teaser_1200.webp",
     "width": 1200,
     "height": 308,
     "bytes": 59150
    },
    {
     "src": "static/media/figures/teaser.webp",
     "width": 2400,
     "height": 616,
     "bytes": 154926
    }
   ]
  },
  "pipeline": {
   "src": "static/media/method/pipeline.webp",
   "width": 2346,
   "height": 1279,
   "bytes": 187988,
   "alt": "Rendering pipeline of 3DSS in five stages: preprocessing, forward shading, tiling and sorting, per-pixel rasterization with depth-interval surface grouping and coverage compositing, and output. Gradients flow back to the surfel attributes and the environment map.",
   "caption": "Rendering pipeline of 3DSS. Custom operations are shown in red, intermediate buffers in green, and learnable or discrete inputs on the left. (1) Preprocessing: each surfel is transformed to camera space, and its T-matrix is constructed for the analytic ray-surfel intersection and the screen-space bounding box. (2) Forward shading: every surfel is shaded before rasterization, which yields a pre-shaded linear radiance. (3) Tiling and sorting: surfels are binned into screen-space tiles and radix-sorted by the start of their depth interval. (4) Per-pixel rasterization: overlapping depth intervals are merged into surface layers, and the accumulated weight of each layer gives its coverage opacity, which drives front-to-back compositing. (5) Output: the composited HDR image is blended with the background, then tone-mapped and gamma-corrected.",
   "bg": "light"
  },
  "grouping": {
   "src": "static/media/method/grouping.webp",
   "width": 1617,
   "height": 1307,
   "bytes": 142726,
   "alt": "Depth-interval grouping. In world space, surfels on two overlapping surfaces; in view space, each surfel occupies a depth interval and overlapping intervals merge into one layer, separated from the next by a gap; in screen space, the surfels covering a pixel are averaged per layer.",
   "caption": "Depth-interval grouping. Surfels sorted by the start of their depth interval join the current layer while their depth intervals overlap; a gap starts a new one.",
   "bg": "light"
  },
  "compositing": {
   "src": "static/media/method/compositing.webp",
   "width": 1836,
   "height": 776,
   "bytes": 64112,
   "alt": "Layer compositing. Two surface layers, red in front and blue behind, overlap at a pixel; the output color is alpha1 times the first layer color plus alpha2 times one minus alpha1 times the second.",
   "caption": "Layer compositing. Layers are composited front to back with their coverage opacities.",
   "bg": "light"
  },
  "social": {
   "src": "static/media/social/og_image.jpg",
   "width": 1200,
   "height": 630,
   "bytes": 71524,
   "alt": "3DSS: 3D Surface Splatting for Inverse Rendering. The 3DSS reconstruction of the TensoIR Armadillo shown in four slices: PBR rendering, albedo, normals and depth.",
   "caption": "3DSS: 3D Surface Splatting for Inverse Rendering",
   "bg": "dark"
  },
  "favicon": {
   "src": "static/media/social/favicon.png",
   "width": 64,
   "height": 64,
   "bytes": 4034,
   "alt": "3DSS icon: three overlapping surfels",
   "caption": "",
   "bg": "transparent",
   "svg": "static/media/social/favicon.svg"
  }
 },
 "compare": {},
 "groups": {
  "hero": [
   "armadillo_sweep"
  ],
  "figures": [
   "teaser",
   "pipeline",
   "grouping",
   "compositing"
  ],
  "decomp": [
   "armadillo_decomp"
  ],
  "nvs": [
   "armadillo_nvs"
  ],
  "relight_videos": [
   "relight_armadillo_bridge",
   "relight_armadillo_fireplace",
   "relight_ficus_forest",
   "relight_ficus_night"
  ],
  "meshbake": [
   "meshbake_gnome_pipeline",
   "meshbake_gnome_materials",
   "meshbake_teapot_pipeline",
   "meshbake_teapot_materials"
  ],
  "viewer": [
   "viewer_armadillo",
   "viewer_bunny",
   "viewer_dragon"
  ]
 },
 "extra": {
  "images": {
   "decomp_env_pano": {
    "src": "static/media/decomp/armadillo_env_pano.png",
    "width": 512,
    "height": 256,
    "bytes": 20599,
    "label": "Recovered Illumination"
   },
   "gnome_tex_albedo": {
    "src": "static/media/meshbake/gnome_tex_albedo.webp",
    "thumb": "static/media/meshbake/gnome_tex_albedo_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 243474,
    "label": "Albedo Map",
    "object": "gnome"
   },
   "gnome_tex_normal": {
    "src": "static/media/meshbake/gnome_tex_normal.webp",
    "thumb": "static/media/meshbake/gnome_tex_normal_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 160448,
    "label": "Normal Map",
    "object": "gnome"
   },
   "gnome_tex_roughness": {
    "src": "static/media/meshbake/gnome_tex_roughness.webp",
    "thumb": "static/media/meshbake/gnome_tex_roughness_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 205618,
    "label": "Roughness Map",
    "object": "gnome"
   },
   "gnome_tex_uv_charts": {
    "src": "static/media/meshbake/gnome_tex_uv_charts.webp",
    "thumb": "static/media/meshbake/gnome_tex_uv_charts_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 520718,
    "label": "UV Charts",
    "object": "gnome"
   },
   "gnome_tex_uv_wireframe": {
    "src": "static/media/meshbake/gnome_tex_uv_wireframe.webp",
    "thumb": "static/media/meshbake/gnome_tex_uv_wireframe_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 754818,
    "label": "UV Wireframe on Albedo",
    "object": "gnome"
   },
   "gnome_tex_uv_wireframe_detail": {
    "src": "static/media/meshbake/gnome_tex_uv_wireframe_detail.webp",
    "thumb": "static/media/meshbake/gnome_tex_uv_wireframe_detail_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 636480,
    "label": "UV Wireframe Detail",
    "object": "gnome"
   },
   "teapot_tex_albedo": {
    "src": "static/media/meshbake/teapot_tex_albedo.webp",
    "thumb": "static/media/meshbake/teapot_tex_albedo_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 247818,
    "label": "Albedo Map",
    "object": "teapot"
   },
   "teapot_tex_normal": {
    "src": "static/media/meshbake/teapot_tex_normal.webp",
    "thumb": "static/media/meshbake/teapot_tex_normal_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 147974,
    "label": "Normal Map",
    "object": "teapot"
   },
   "teapot_tex_roughness": {
    "src": "static/media/meshbake/teapot_tex_roughness.webp",
    "thumb": "static/media/meshbake/teapot_tex_roughness_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 219426,
    "label": "Roughness Map",
    "object": "teapot"
   },
   "teapot_tex_uv_charts": {
    "src": "static/media/meshbake/teapot_tex_uv_charts.webp",
    "thumb": "static/media/meshbake/teapot_tex_uv_charts_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 757098,
    "label": "UV Charts",
    "object": "teapot"
   },
   "teapot_tex_uv_wireframe": {
    "src": "static/media/meshbake/teapot_tex_uv_wireframe.webp",
    "thumb": "static/media/meshbake/teapot_tex_uv_wireframe_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 980884,
    "label": "UV Wireframe on Albedo",
    "object": "teapot"
   },
   "teapot_tex_uv_wireframe_detail": {
    "src": "static/media/meshbake/teapot_tex_uv_wireframe_detail.webp",
    "thumb": "static/media/meshbake/teapot_tex_uv_wireframe_detail_thumb.webp",
    "width": 1536,
    "height": 1536,
    "bytes": 686178,
    "label": "UV Wireframe Detail",
    "object": "teapot"
   }
  },
  "meshbake_objects": [
   {
    "key": "gnome",
    "label": "Gnome",
    "scene": "Stanford-ORB Gnome",
    "pipeline": "meshbake_gnome_pipeline",
    "materials": "meshbake_gnome_materials",
    "images": [
     "gnome_tex_albedo",
     "gnome_tex_normal",
     "gnome_tex_roughness",
     "gnome_tex_uv_charts",
     "gnome_tex_uv_wireframe",
     "gnome_tex_uv_wireframe_detail"
    ],
    "webgl": "static/media/meshbake/gnome_asset.js"
   },
   {
    "key": "teapot",
    "label": "Teapot",
    "scene": "Stanford-ORB Teapot",
    "pipeline": "meshbake_teapot_pipeline",
    "materials": "meshbake_teapot_materials",
    "images": [
     "teapot_tex_albedo",
     "teapot_tex_normal",
     "teapot_tex_roughness",
     "teapot_tex_uv_charts",
     "teapot_tex_uv_wireframe",
     "teapot_tex_uv_wireframe_detail"
    ],
    "webgl": "static/media/meshbake/teapot_asset.js"
   }
  ],
  "webgl": {
   "assets": [
    {
     "key": "gnome",
     "label": "Gnome",
     "scene": "Stanford-ORB Gnome",
     "script": "static/media/meshbake/gnome_asset.js",
     "bytes": 6099701,
     "asset_key": "gnome",
     "faces": 200000,
     "vertices": 127479
    },
    {
     "key": "teapot",
     "label": "Teapot",
     "scene": "Stanford-ORB Teapot",
     "script": "static/media/meshbake/teapot_asset.js",
     "bytes": 6606278,
     "asset_key": "teapot",
     "faces": 200000,
     "vertices": 145335
    }
   ],
   "note": "Each script registers its asset in window.SHOWCASE_ASSETS[asset_key] (UV-textured mesh, base64 buffers and JPEG data URIs) for a WebGL 2 viewer. ~6 MB each: load on demand."
  }
 }
};
