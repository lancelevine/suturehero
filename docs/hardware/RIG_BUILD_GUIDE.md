# SutureHero rig build guide (draft, 2026-11-30)

How to build a practice rig that SutureHero can track. Written from what is in
the code and in Lance's measurements so far. Items marked **(Lance to fill in)**
are not known to the agents yet. Nothing here is a validated medical device;
tracking accuracy is approximate.

## Parts list

| Part | What is known | Where it is used |
| --- | --- | --- |
| Needle driver, forceps, scissors | Ordinary practice instruments | Each carries one marker ring |
| Marker rings (`ring8`) | 8 faces, 19 mm pads, one ArUco marker per face (OpenCV `DICT_4X4_50`). The detected black square is **12 mm**; the white label around it is 16 mm | Instrument pose |
| Marker IDs | Needle driver 0–7, forceps 10–17, scissors 20–27 | Tells the instruments apart |
| Camera (today) | One webcam | Single-camera tracking (depth from marker size, approximate) |
| Cameras (planned) | Two OV9281 USB 2.0 cameras: monochrome, global shutter, 1280×800, up to 120 fps (MJPEG), not hardware-synchronised | Stereo tracking |
| Jaw sensor | nRF52840 board (Pro Micro / nice!nano style) + OH49E/SS49E linear Hall sensor + small magnet, LiPo battery; one board per instrument | Jaw opening over Bluetooth |
| Stereo checkerboard | 9 × 7 squares, 16 mm (default; measure your print) | Stereo calibration |
| Ring print/mount files | **(Lance to fill in)** | |
| Camera mount / platform | 3D-printed platform planned **(Lance to fill in: files, dimensions)** | Keeps the cameras fixed |
| Practice pad / vessel | **(Lance to fill in)** | |

## 1. Marker rings

1. Print the markers at a size where the **black square measures 12 mm**. Measure
   it with a ruler after printing: printers often scale pages.
2. Stick one marker on each of the 8 pads of the ring, in ID order around the
   ring (needle driver 0–7, forceps 10–17, scissors 20–27).
3. Fix the ring to the instrument handle so it cannot rotate.
   **(Lance to fill in: where on the handle, and how it is fixed.)**

## 2. Jaw sensor

Firmware: `firmware/hall-jaw/hall-jaw.ino` (Arduino IDE board "Seeed XIAO BLE
Sense - nRF52840", package "Seeed nRF52 mbed-enabled Boards", library ArduinoBLE).

Wiring (from the firmware):

- Sensor pin 1 (VCC) → board pin 1.15 (powered only while reading, to save battery)
- Sensor pin 2 (GND) → GND
- Sensor pin 3 (OUT) → board pin 0.02
- Optional: 100 nF capacitor between 1.15 and GND, close to the sensor

For a second instrument, change `DEVICE_NAME` in the firmware (e.g.
"SutureHero Jaw 2") so the boards can be told apart in Chrome's device list.
**(Lance to fill in: where the sensor and magnet sit on the jaws.)**

In the app: open the Bluetooth jaw sensor panel, connect, then calibrate closed
and open.

## 3. Cameras

- Place the camera about **25–35 cm** from the work area (the app's suggested
  distance), looking down at an angle so the rings stay visible while you work.
- Fix the camera so it cannot move; the app warns when it thinks the camera moved.
- With the OV9281s, the app asks for 1280×800 at a high frame rate. Monochrome
  is fine: nothing in tracking needs colour.
- For two cameras: mount them a fixed distance apart, both seeing the work area,
  then do the stereo calibration (README → *Camera tracking*).
  **(Lance to fill in: spacing and angle once the platform is designed.)**

## 4. First check in the app

1. **? Guide → Show welcome tour** walks through camera, calibration, a guided
   stitch and the first score.
2. The status strip above the scene shows the setup checklist; each item opens
   the step it needs.
3. If something goes wrong, **? Guide → Report a problem** downloads a small file
   to send to the developer.
