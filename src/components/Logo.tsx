type LogoProps = {
  size?: number;
};

export function Logo({ size = 22 }: LogoProps) {
  const height = Math.round(size * (95 / 86));

  return (
    <img
      className="logo"
      src="/f.svg"
      width={size}
      height={height}
      alt=""
    />
  );
}
