import { Composition } from 'remotion';
import { canvas } from './plan';
import { FPS, Short, planFrames, type Plan } from './Short';

const defaultPlan: Plan = { style: 'aesthetic', segments: [] };

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Short"
    component={Short}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={30}
    defaultProps={defaultPlan}
    calculateMetadata={({ props }) => ({ durationInFrames: planFrames(props), ...canvas(props.format) })}
  />
);
