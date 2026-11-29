export function BrandMark({ light = false }: { light?: boolean }) {
  return <img className="km-wordmark-image" src={light ? "/brand/logo.svg#light" : "/brand/logo.svg"} alt="KisanMitra" width="230" height="64" />;
}
