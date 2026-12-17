import { Composition } from 'remotion';
import { FPS, Plan, Short, planFrames } from './Short';

const defaultPlan: Plan = { style: 'vlog', title: 'Auto Shorts', segments: [] };

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Short"
    component={Short}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={30}
    defaultProps={defaultPlan}
    calculateMetadata={({ props }) => ({ durationInFrames: planFrames(props) })}
  />
);
