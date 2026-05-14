import { useTexture, useGLTF } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Component, Suspense, useMemo, type ReactNode, type ErrorInfo } from "react";
import * as THREE from "three";

const BACKGROUND_Z = -5;

function SimpleAvatar({ url }: { url: string }) {
	const { scene } = useGLTF(url);
	const cloned = useMemo(() => scene.clone(true), [scene]);

	return (
		<group position={[0, -0.5, 1.5]} scale={1.8} dispose={null}>
			<primitive object={cloned} />
		</group>
	);
}

function BackgroundPlane({ url }: { url: string }) {
	const texture = useTexture(url);

	const dimensions = useMemo(() => {
		const img = texture.image as { width: number; height: number } | undefined;
		if (!img) return { width: 20, height: 15 };
		const aspect = img.width / img.height;
		return { width: 15 * aspect, height: 15 };
	}, [texture.image]);

	return (
		<mesh position={[0, 0, BACKGROUND_Z]} renderOrder={-1000}>
			<planeGeometry args={[dimensions.width, dimensions.height]} />
			<meshBasicMaterial
				map={texture}
				toneMapped={false}
				depthWrite={false}
				depthTest={false}
			/>
		</mesh>
	);
}

function PreviewScene({
	modelUrl,
	backgroundUrl,
}: {
	modelUrl: string | null;
	backgroundUrl: string | null;
}) {
	return (
		<>
			<ambientLight intensity={0.6} />
			<directionalLight position={[5, 5, 5]} intensity={0.8} />
			{backgroundUrl && <BackgroundPlane url={backgroundUrl} />}
			{modelUrl && <SimpleAvatar url={modelUrl} />}
		</>
	);
}

interface AvatarPreviewProps {
	modelUrl: string | null;
	backgroundUrl: string | null;
}

function AvatarPreviewInner({ modelUrl, backgroundUrl }: AvatarPreviewProps) {
	return (
		<Canvas
			camera={{ position: [0, 0, 1], fov: 90 }}
			style={{ width: "100%", height: "100%" }}
			gl={{ preserveDrawingBuffer: true }}
		>
			<Suspense fallback={null}>
				<PreviewScene modelUrl={modelUrl} backgroundUrl={backgroundUrl} />
			</Suspense>
		</Canvas>
	);
}

class PreviewErrorBoundary extends Component<
	{ children: ReactNode },
	{ hasError: boolean }
> {
	constructor(props: { children: ReactNode }) {
		super(props);
		this.state = { hasError: false };
	}

	static getDerivedStateFromError() {
		return { hasError: true };
	}

	componentDidCatch(error: Error, info: ErrorInfo) {
		console.error("[AvatarPreview]", error, info);
	}

	render() {
		if (this.state.hasError) {
			return (
				<div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
					Sem preview disponivel
				</div>
			);
		}
		return this.props.children;
	}
}

export function AvatarPreview({ modelUrl, backgroundUrl }: AvatarPreviewProps) {
	if (!modelUrl && !backgroundUrl) {
		return (
			<div className="aspect-[4/3] overflow-hidden rounded-md border bg-muted flex items-center justify-center text-sm text-muted-foreground">
				Selecione avatar e background
			</div>
		);
	}

	return (
		<div className="aspect-[4/3] overflow-hidden rounded-md border bg-muted">
			<PreviewErrorBoundary>
				<Suspense
					fallback={
						<div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
							Carregando preview...
						</div>
					}
				>
					<AvatarPreviewInner modelUrl={modelUrl} backgroundUrl={backgroundUrl} />
				</Suspense>
			</PreviewErrorBoundary>
		</div>
	);
}