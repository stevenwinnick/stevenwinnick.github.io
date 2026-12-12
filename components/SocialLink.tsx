import type { SocialLink as SocialLinkData } from "@/data/navigation";
import styles from "./SocialLink.module.css";

/**
 * A social icon link that grows and spins 360 degrees clockwise on hover, and
 * smoothly reverses counter-clockwise when unhovered (including mid-spin).
 */
export default function SocialLink({ social }: { social: SocialLinkData }) {
  return (
    <a
      href={social.href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={social.label}
      className={styles.link}
    >
      <span
        aria-hidden="true"
        className={styles.icon}
        // Safari before 15.4 only understands the prefixed properties, and
        // without a mask the span is a solid square.
        style={{
          WebkitMaskImage: `url(${social.icon})`,
          WebkitMaskSize: "contain",
          WebkitMaskPosition: "center",
          WebkitMaskRepeat: "no-repeat",
          maskImage: `url(${social.icon})`,
          maskSize: "contain",
          maskPosition: "center",
          maskRepeat: "no-repeat",
        }}
      />
    </a>
  );
}
