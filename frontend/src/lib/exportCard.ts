import type { PlayerDetail } from "@/types/pitchiq";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function downloadPlayerCardPng(player: PlayerDetail): void {
  const width = 900;
  const height = 520;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Stadium-at-night pitch green gradient background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#05140F");
  bg.addColorStop(0.55, "#0B3D2E");
  bg.addColorStop(1, "#071E17");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle mowed grass vertical stripes
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  for (let x = 0; x < width; x += 90) {
    ctx.fillRect(x, 0, 45, height);
  }

  // Floodlight top-right amber glow
  const glow = ctx.createRadialGradient(width - 120, 40, 10, width - 120, 40, 320);
  glow.addColorStop(0, "rgba(245,183,0,0.22)");
  glow.addColorStop(1, "rgba(245,183,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer amber border
  ctx.strokeStyle = "rgba(245,183,0,0.55)";
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, width - 32, height - 32);

  // Brand header
  ctx.fillStyle = "#F5B700";
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText("PITCHIQ  //  PLAYER PROFILE CARD", 48, 62);

  ctx.fillStyle = "rgba(248,250,252,0.7)";
  ctx.font = "14px monospace";
  ctx.fillText(`ID #${player.id}  •  ${(player.source || "sportmonks").toUpperCase()}`, width - 270, 62);

  // Initials Avatar Circle
  ctx.beginPath();
  ctx.arc(112, 168, 56, 0, Math.PI * 2);
  ctx.fillStyle = "#C8102E";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#F5B700";
  ctx.stroke();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = "bold 38px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(getInitials(player.fullname), 112, 170);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Player Name & Country
  ctx.fillStyle = "#F8FAFC";
  ctx.font = "bold 38px system-ui, sans-serif";
  ctx.fillText(player.fullname.slice(0, 28), 192, 152);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = "20px system-ui, sans-serif";
  const subtitle = [player.country_name, player.continent_name, player.age ? `Age ${Math.round(player.age)}` : null]
    .filter(Boolean)
    .join("  •  ");
  ctx.fillText(subtitle, 192, 188);

  // Role pills
  const drawBadge = (x: number, y: number, label: string, bgHex: string, textHex: string) => {
    ctx.font = "bold 15px monospace";
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = bgHex;
    ctx.fillRect(x, y - 20, tw + 24, 30);
    ctx.fillStyle = textHex;
    ctx.fillText(label, x + 12, y);
    return x + tw + 36;
  };

  let bx = 192;
  bx = drawBadge(bx, 224, `ROLE: ${player.position.toUpperCase()}`, "#F5B700", "#05140F");
  if (player.predicted_role) {
    drawBadge(
      bx,
      224,
      `ML: ${player.predicted_role.toUpperCase()} (${Math.round((player.confidence || 0) * 100)}%)`,
      "#C8102E",
      "#FFFFFF"
    );
  }

  // Profile Attributes Row
  ctx.fillStyle = "rgba(5,20,15,0.65)";
  ctx.fillRect(48, 264, width - 96, 76);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.strokeRect(48, 264, width - 96, 76);

  const attrs = [
    ["BATTING", player.battingstyle || "Unknown"],
    ["BOWLING", player.bowlingstyle || "None / Unknown"],
    ["GENDER", player.gender === "f" ? "Female" : player.gender === "m" ? "Male" : "N/A"],
    ["CLUSTER", player.cluster_label ? player.cluster_label.split(" ")[0] : `C${player.cluster_id ?? 0}`],
  ];
  attrs.forEach(([k, v], i) => {
    const x = 68 + i * 200;
    ctx.fillStyle = "#F5B700";
    ctx.font = "bold 12px monospace";
    ctx.fillText(k, x, 290);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(v.slice(0, 22), x, 320);
  });

  // Probability Bars
  ctx.fillStyle = "#F5B700";
  ctx.font = "bold 14px monospace";
  ctx.fillText("CATBOOST ROLE PROBABILITIES (PROFILE-ONLY MODEL)", 48, 376);

  const roles = ["Allrounder", "Batsman", "Bowler", "Wicketkeeper"];
  const barColors = ["#F5B700", "#22C55E", "#C8102E", "#38BDF8"];
  roles.forEach((role, idx) => {
    const prob = player.probabilities?.[role] ?? 0;
    const colX = idx < 2 ? 48 : 470;
    const rowY = 408 + (idx % 2) * 44;
    ctx.fillStyle = "#E2E8F0";
    ctx.font = "15px system-ui, sans-serif";
    ctx.fillText(role, colX, rowY);

    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(colX + 120, rowY - 14, 200, 16);
    ctx.fillStyle = barColors[idx];
    ctx.fillRect(colX + 120, rowY - 14, Math.max(4, Math.round(prob * 200)), 16);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "bold 14px monospace";
    ctx.fillText(`${(prob * 100).toFixed(1)}%`, colX + 332, rowY);
  });

  // Footer disclaimer
  ctx.fillStyle = "rgba(248,250,252,0.55)";
  ctx.font = "12px monospace";
  ctx.fillText(
    "PitchIQ • CatBoost (depth 6, SMOTE) • 39.2% 4-role test accuracy • Profile attributes only (no match stats)",
    48,
    488
  );

  const link = document.createElement("a");
  link.download = `pitchiq-${player.fullname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
