type AlpanaDividerProps = {
  color?: string;
  className?: string;
};

/** Border 7 leaf-vine divider (Karn-selected). */
export function AlpanaDivider({ className }: AlpanaDividerProps) {
  return (
    <div
      className={className}
      aria-hidden="true"
      style={{
        height: 26,
        backgroundImage: 'url("/border-7.svg")',
        backgroundRepeat: "repeat-x",
        backgroundPosition: "center",
        backgroundSize: "auto 100%",
        opacity: 0.9,
      }}
    />
  );
}

export default AlpanaDivider;
