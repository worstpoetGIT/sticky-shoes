import { useSyncExternalStore } from 'react';
import { BleManager, State, type Characteristic, type Device, type Subscription } from 'react-native-ble-plx';
import { core, type CoreEvent, type GoalName, type Output, type Sample } from './core';
import { feel } from './haptics';
import { log } from './log';
import { accountId, deviceId, isAccountId, saveWatchKey, watchKey } from './store';

const SERVICE = 'FE86';
const WRITE = 'FE01';
const NOTIFY = 'FE02';
const SEARCH_SECONDS = 15;

type Phase = 'off' | 'connecting' | 'ready' | 'busy';
type WatchState = {
  phase: Phase;
  message: string;
  steps: number | null;
  calories: number | null;
  distance: number | null;
  minutes: number | null;
  syncedAt: Date | null;
};

let state: WatchState = {
  phase: 'off',
  message: 'Not connected',
  steps: null,
  calories: null,
  distance: null,
  minutes: null,
  syncedAt: null,
};
const listeners = new Set<() => void>();
const set = (change: Partial<WatchState>) => {
  state = { ...state, ...change };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useWatch = () => useSyncExternalStore(subscribe, () => state);

const manager = new BleManager();
// Raised on every connect and release, so that late callbacks of an old connection are ignored
let attempt = 0;
let device: Device | null = null;
let subscriptions: Subscription[] = [];
let writes: Promise<unknown> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
let writeLimit = 182;
let withResponse = false;

const seconds = (time = Date.now()) => Math.floor(time / 1000);
const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function connect() {
  if (state.phase !== 'off') return;
  const account = await accountId();
  if (!isAccountId(account)) {
    set({ message: 'Add your Huawei account ID in Settings first.' });
    feel.failed();
    return;
  }
  const mine = ++attempt;
  const current = () => mine === attempt;
  set({ phase: 'connecting', message: 'Looking for the watch…' });
  try {
    await bluetoothOn();
    const found = await findWatch(current);
    if (!current()) return;
    set({ message: `Connecting to ${found.name}…` });
    log(`Connecting to ${found.name}`);
    const connected = await found.connect({ timeout: 15_000 });
    if (!current()) {
      connected.cancelConnection().catch(() => {}); // released in the meantime
      return;
    }
    device = connected;
    subscriptions.push(
      device.onDisconnected((error) => {
        if (current()) stop(`The watch disconnected${error ? `: ${error.message}` : ''}`, true);
      }),
    );
    await device.discoverAllServicesAndCharacteristics();
    const writer = (await device.characteristicsForService(SERVICE)).find((item) => is(item, WRITE));
    if (!writer) throw new Error('This device has no Huawei channel.');
    withResponse = writer.isWritableWithResponse;
    writeLimit = Math.max(20, (device.mtu || 185) - 3);
    log(`Channel open, ${writeLimit} bytes per write, ${withResponse ? 'with' : 'without'} response`);

    subscriptions.push(
      device.monitorCharacteristicForService(SERVICE, NOTIFY, (error, item) => {
        if (!current()) return;
        if (error) return log(`Listening stopped: ${error.message}`);
        if (item?.value) run(() => core({ do: 'receive', bytes: item.value! }));
      }),
    );
    await new Promise((done) => setTimeout(done, 800)); // the library does not say when listening has begun
    const [id, key] = [await deviceId(), await watchKey()];
    if (!current()) return;
    log(key ? 'Using the saved pairing' : 'Pairing for the first time');
    set({ message: key ? 'Unlocking the watch…' : 'Pairing. Look at your watch.' });
    const start = {
      do: 'start' as const,
      device_id: id,
      account_id: account,
      watch_name: found.name ?? 'HUAWEI WATCH',
      key,
      now: seconds(),
      utc_offset: -new Date().getTimezoneOffset() * 60,
      max_write: writeLimit,
    };
    run(() => core(start));
  } catch (error) {
    if (current()) stop(reason(error), true);
  }
}

export function sync() {
  if (state.phase !== 'ready') return;
  set({ phase: 'busy', message: 'Reading today…' });
  const midnight = new Date().setHours(0, 0, 0, 0);
  run(() => core({ do: 'sync', from: seconds(midnight), to: seconds() }));
}

export function sendGoals(goals: Partial<Record<GoalName, number>>) {
  if (state.phase !== 'ready') return;
  log(`Sending goals ${JSON.stringify(goals)}`);
  set({ phase: 'busy', message: 'Sending goals…' });
  run(() => core({ do: 'goals', goals, now: seconds() }));
}

/** Let go of the watch, so that Huawei Health can have it back. */
export const release = () => stop('Not connected', false);

function stop(message: string, failed: boolean) {
  attempt++;
  clearTimeout(timer);
  manager.stopDeviceScan().catch(() => {});
  subscriptions.forEach((subscription) => subscription.remove());
  subscriptions = [];
  device?.cancelConnection().catch(() => {});
  device = null;
  writes = Promise.resolve();
  log(failed ? `✗ ${message}` : 'Released the watch');
  set({ phase: 'off', message });
  if (failed) feel.failed();
}

async function bluetoothOn() {
  const now = await manager.state();
  if (now === State.PoweredOn) return;
  await new Promise<void>((done, fail) => {
    const give = setTimeout(() => finish(new Error('Bluetooth is off or not allowed for this app.')), 5000);
    const watching = manager.onStateChange((next) => next === State.PoweredOn && finish(), true);
    function finish(error?: Error) {
      clearTimeout(give);
      watching.remove();
      if (error) fail(error);
      else done();
    }
  });
}

const isHuawei = (item: Device) => /huawei/i.test(item.name ?? item.localName ?? '');

async function findWatch(current: () => boolean): Promise<Device> {
  // A paired watch may already be connected to the iPhone, and then it does not show up in a scan
  const connected = await manager.connectedDevices([SERVICE]);
  log(`${connected.length} Huawei device(s) already connected to the iPhone`);
  if (connected[0]) return connected[0];
  return new Promise((done, fail) => {
    const give = setTimeout(
      () => finish(undefined, new Error('No watch found. Is Huawei Health still holding it? Turn off its Bluetooth access, then try again.')),
      SEARCH_SECONDS * 1000,
    );
    manager
      .startDeviceScan(null, null, (error, item) => {
        if (!current()) return clearTimeout(give);
        if (error) finish(undefined, error);
        else if (item && isHuawei(item)) finish(item);
      })
      .catch((error) => finish(undefined, error));
    function finish(found?: Device, error?: Error) {
      clearTimeout(give);
      manager.stopDeviceScan().catch(() => {});
      if (found) done(found);
      else fail(error);
    }
  });
}

const is = (item: Characteristic, short: string) => item.uuid.toUpperCase().includes(short);

/** Give the core something, then do what it says. */
function run(step: () => Output) {
  try {
    const out = step();
    if (out.timeout !== null) {
      clearTimeout(timer);
      timer = setTimeout(() => run(() => core({ do: 'timeout' })), out.timeout * 1000);
    }
    out.frames.forEach(write);
    for (const event of out.events) {
      handle(event);
      if (event.is === 'failed') return;
    }
  } catch (error) {
    stop(reason(error), true);
  }
}

function write(frame: string) {
  const bytes = Uint8Array.from(atob(frame), (letter) => letter.charCodeAt(0));
  log(`→ ${bytes.length} bytes${bytes[3] === 0 ? `, ${hex(bytes[4])}/${hex(bytes[5])}` : ', part'}`);
  const mine = attempt;
  for (let at = 0; at < bytes.length; at += writeLimit) {
    const part = btoa(String.fromCharCode(...bytes.subarray(at, at + writeLimit)));
    writes = writes
      .then(() => {
        if (mine !== attempt || !device) return;
        return withResponse
          ? device.writeCharacteristicWithResponseForService(SERVICE, WRITE, part)
          : device.writeCharacteristicWithoutResponseForService(SERVICE, WRITE, part);
      })
      .catch((error) => {
        if (mine === attempt) stop(`Writing failed: ${reason(error)}`, true);
      });
  }
}

const hex = (byte: number) => byte.toString(16).padStart(2, '0').toUpperCase();

const UNITS: Record<GoalName, string> = { steps: 'steps', move: 'kcal', exercise: 'min', stand: 'h' };

function handle(event: CoreEvent) {
  switch (event.is) {
    case 'confirm':
      log('The watch may ask you to accept the pairing');
      return set({ message: 'Accept on your watch if it asks.' });
    case 'key':
      log('✓ Paired');
      saveWatchKey(event.key).catch((error) => log(`✗ Could not save the pairing: ${reason(error)}`));
      return;
    case 'rings':
      return log(`Ring goals ${event.supported ? 'supported' : 'NOT supported'}, capabilities ${event.capabilities}`);
    case 'ready':
      clearTimeout(timer);
      log('✓ Ready');
      feel.done();
      return set({ phase: 'ready', message: 'Connected' });
    case 'totals':
      log(`Totals: ${event.steps} steps, ${event.calories} kcal, ${event.distance} m`);
      log(`Totals raw: ${event.raw}`);
      return set({ steps: event.steps, calories: event.calories, distance: event.distance });
    case 'samples': {
      const count = (has: (minute: Sample) => number | null) =>
        event.samples.filter((minute) => has(minute) !== null).length;
      log(
        `${event.samples.length} minutes: ${count((m) => m.steps)} with steps, ${count((m) => m.heart)} with heart rate, ${count((m) => m.calories)} with calories`,
      );
      return set({ minutes: event.samples.length });
    }
    case 'synced':
      clearTimeout(timer);
      log('✓ Synced');
      feel.done();
      return set({ phase: 'ready', message: 'Synced', syncedAt: new Date() });
    case 'goal_answer':
      return log(
        event.code === null
          ? `✗ ${event.goal}: no answer from the watch`
          : `${event.code === 100_000 ? '✓' : '✗'} ${event.goal}: the watch answered ${event.code}`,
      );
    case 'goals_done':
      clearTimeout(timer);
      feel.done();
      return set({ phase: 'ready', message: 'Goals sent. Check the rings on your watch.' });
    case 'watch_goal':
      return log(`⌚ Goal on the watch: ${event.goal} ${event.value} ${UNITS[event.goal]}`);
    case 'other':
      return log(`⌚ ${hex(event.service)}/${hex(event.command)} ${event.body}`);
    case 'failed':
      return stop(event.why, true);
  }
}
