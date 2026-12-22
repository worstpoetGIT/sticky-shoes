import type { WithSpringConfig } from 'react-native-reanimated';

// All movement runs on the thread that draws, at whatever rate the screen can do (60, 90 or 120 times a second)

/** For anything that lands somewhere: quick, no bounce, and it can be caught halfway */
export const LAND: WithSpringConfig = { duration: 340, dampingRatio: 1 };
export const LIVELY: WithSpringConfig = { duration: 320, dampingRatio: 0.72 };
