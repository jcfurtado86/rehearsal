import { Loader } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { memo, Suspense } from "react";
import { useAvatarStore } from "@/stores/avatar-store";
import { AvatarErrorBoundary } from "./AvatarErrorBoundary";
import { Experience } from "./Experience";

export const AvatarScene = memo(function AvatarScene() {
	const modelPath = useAvatarStore((s) => s.modelPath);
	const backgroundImage = useAvatarStore((s) => s.backgroundImage);
	const sceneKey = `${modelPath}|${backgroundImage}`;

	return (
		<AvatarErrorBoundary>
			<div className="relative w-full h-full bg-[#2d2d2d]">
				<Canvas
					shadows
					camera={{ position: [0, 0, 8], fov: 42 }}
					style={{ height: "100%", width: "100%" }}
				>
					<Suspense fallback={null} key={sceneKey}>
						<Experience />
					</Suspense>
				</Canvas>
				<Loader
					containerStyles={{
						position: "absolute",
						inset: 0,
						background:
							"linear-gradient(to bottom, rgba(20,20,20,0.7), rgba(20,20,20,0.82))",
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						pointerEvents: "none",
					}}
					innerStyles={{
						width: "58%",
						maxWidth: "260px",
					}}
					barStyles={{
						height: "3px",
						background: "hsl(var(--primary))",
					}}
					dataStyles={{
						marginTop: "10px",
						fontFamily: "var(--font-sans, sans-serif)",
						fontSize: "11px",
						letterSpacing: "0.04em",
						color: "hsl(var(--foreground))",
						opacity: 0.9,
					}}
					dataInterpolation={(p) => `Carregando avatar ${p.toFixed(0)}%`}
					initialState={(active) => active}
				/>
			</div>
		</AvatarErrorBoundary>
	);
});
