import type { PublicResponseConstructor } from '../../common/serializers/interfaces/public-response-constructor.js';
import { LiveHealthResponseSerializer } from './live-health-response-serializer.js';

export const HealthResponseSchemas: Readonly<
  Record<string, PublicResponseConstructor>
> = {
  HealthController_live: LiveHealthResponseSerializer,
  HealthController_ready: LiveHealthResponseSerializer,
};
