// @vitest-environment happy-dom
import {beforeEach,expect,it,vi} from 'vitest';
import {mountTrackerTypeSetting} from './trackerTypeSetting';
import {TRACKING_STORAGE_KEYS} from './trackingStorage';

function mount(){
 document.body.innerHTML='<select id="type"><option value="prism">Prism</option><option value="ring6">Ring 6</option><option value="ring8">Ring 8</option></select><p id="status"></p><p id="description"></p>';
 const select=document.querySelector<HTMLSelectElement>('#type')!;
 const changed=vi.fn();
 const setting=mountTrackerTypeSetting({select,status:document.querySelector('#status')!,description:document.querySelector('#description')!,changed});
 return {select,changed,setting};
}

beforeEach(()=>{localStorage.clear();});

it('restores the saved tracker type and describes it',()=>{
 localStorage.setItem(TRACKING_STORAGE_KEYS.trackerType,'ring8');
 const {select,changed,setting}=mount();
 expect(setting.type()).toBe('ring8');
 expect(select.value).toBe('ring8');
 expect(document.querySelector('#status')!.textContent).not.toBe('');
 expect(changed).not.toHaveBeenCalled();
});

it('saves a new choice, resets tracking and switches marker groups',()=>{
 const {select,changed,setting}=mount();
 const before=setting.markerGroups();
 select.value='ring6';
 select.dispatchEvent(new Event('change'));
 expect(setting.type()).toBe('ring6');
 expect(changed).toHaveBeenCalledTimes(1);
 expect(localStorage.getItem(TRACKING_STORAGE_KEYS.trackerType)).toContain('ring6');
 expect(setting.markerGroups()).not.toBe(before);
});
