// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { describeCase, mountCaseBuilder } from './caseBuilder';

it('describes a case', () => {
  expect(describeCase('scalp', 'jagged', true)).toBe('Scalp · fat, muscle, bone below · Jagged laceration · curved');
  expect(describeCase(undefined, '', false)).toBe('Standard skin · fat, muscle, bone below · Clean cut');
});

it('gathers the site, wound and shape into one Case section', () => {
  document.body.innerHTML = '<div id="setup"><label>Body site <select id="body-site"><option value="">—</option><option value="hand">Hand</option></select></label></div>';
  const assigned: string[] = [];
  const location = { search: '?caseBuilder=1&wound=stellate', href: 'http://x/?caseBuilder=1&wound=stellate', assign: (u: string) => assigned.push(u) } as unknown as Location;
  expect(mountCaseBuilder(document, location, false)).toBeNull();
  const section = mountCaseBuilder(document, location, true)!;
  expect(section.querySelector('#body-site')).not.toBeNull();
  expect((section.querySelector('#case-wound') as HTMLSelectElement).value).toBe('stellate');
  const site = document.getElementById('body-site') as HTMLSelectElement;
  site.value = 'hand';
  site.dispatchEvent(new Event('change'));
  expect(section.querySelector('.case-summary')!.textContent).toContain('fat, muscle, bone below');
  const curved = section.querySelector('#case-curved') as HTMLInputElement;
  curved.checked = true;
  curved.dispatchEvent(new Event('change'));
  expect(assigned.at(-1)).toContain('siteCurvature=1');
  const length = section.querySelector('#case-length') as HTMLSelectElement;
  expect(length.value).toBe('standard');
  expect(length.options[0].textContent).toBe('Short · 30 mm');
  length.value = 'long';
  length.dispatchEvent(new Event('change'));
  expect(assigned.at(-1)).toContain('woundLength=long');
});
