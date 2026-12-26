// While our app is closed Android starts only the code, now and then, without any page
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { inBackground } from './auto';
import { log } from './log';
import { isSignedIn, start } from './server';
import { refresh } from './weather';

const TASK = 'refresh';
/** Minutes, at least */
const EVERY = 20;

TaskManager.defineTask(TASK, async () => {
  try {
    await start();
    if (!isSignedIn()) return BackgroundTask.BackgroundTaskResult.Success;
    await refresh().catch((error) => log(`✗ Weather: ${error}`));
    await inBackground('woken by Android');
    // The widgets are told a moment after a change
    await new Promise((done) => setTimeout(done, 1000));
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    log(`✗ In the background: ${error}`);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});
void TaskManager.isTaskRegisteredAsync(TASK)
  .then((on) => (on ? undefined : BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY })))
  .catch((error) => log(`✗ Background: ${error}`));
