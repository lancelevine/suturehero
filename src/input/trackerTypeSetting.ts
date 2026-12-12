// The tracker type setting on the tracking page: the select box, its saved value per camera
// mode, the description text, and the marker groups that follow from it.
// Moved out of src/tracking.ts (2026-12-12) unchanged.
import {cameraMode} from './cameraDevices';
import {markerGroupsFor,trackerDescriptionText} from './markerGroups';
import {trackerGeometry,type TrackerType} from './prismPose';
import {parseTrackerType,readStored,trackerTypeStorageKey,writeStored} from './trackingStorage';

export type TrackerTypeSettingDeps={
 select:HTMLSelectElement;
 status:HTMLElement;
 description:HTMLElement;
 /** Called after the type changed and before the description updates (resets tracking state). */
 changed:()=>void;
};

export function mountTrackerTypeSetting({select,status,description,changed}:TrackerTypeSettingDeps){
 let trackerType:TrackerType='prism';
 const markerGroups=()=>markerGroupsFor(trackerType);
 function updateDescription(){
  const text=trackerDescriptionText(trackerType,trackerGeometry(trackerType),markerGroups());
  status.textContent=text.status;
  description.textContent=text.description;
 }
 select.addEventListener('change',()=>{
  trackerType=parseTrackerType(select.value);
  changed();
  updateDescription();
  writeStored(trackerTypeStorageKey(cameraMode()),trackerType);
 });
 select.value=parseTrackerType(readStored(trackerTypeStorageKey(cameraMode())));
 trackerType=parseTrackerType(select.value);
 updateDescription();
 // iPhone mode keeps its own saved tracker type; webcam and OV9281 share one (trackerTypeStorageKey).
 window.addEventListener('suturehero:camera-mode-changed',()=>{
  const saved=parseTrackerType(readStored(trackerTypeStorageKey(cameraMode())));
  if(saved===trackerType)return;
  select.value=saved;
  select.dispatchEvent(new Event('change'));
 });
 return {type:()=>trackerType,markerGroups};
}
