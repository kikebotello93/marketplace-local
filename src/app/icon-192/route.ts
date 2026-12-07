import { appIconImage } from "../app-icon-image";

export const dynamic = "force-static";

export function GET() {
  return appIconImage({ width: 192, height: 192 });
}
