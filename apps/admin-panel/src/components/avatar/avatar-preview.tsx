import {
	PerspectiveCamera,
	useGLTF,
	useTexture,
} from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import {
	Component,
	Suspense,
	useLayoutEffect,
	useMemo,
	type ErrorInfo,
	type ReactNode,
} from "react";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { cn } from "@/lib/utils";

const BACKGROUND_DISTANCE = 6;

// If your avatar appears backwards, change this to Math.PI
const AVATAR_Y_ROTATION = 0;


function CameraBackground({ url }: { url: string }) {
	const texture = useTexture(url);
	const { camera, size } = useThree();

	texture.colorSpace = THREE.SRGBColorSpace;

	const dimensions = useMemo(() => {
		const image = texture.image as
			| { width?: number; height?: number }
			| undefined;

		const canvasAspect = size.width / size.height;
		const imageAspect =
			image?.width && image?.height ? image.width / image.height : canvasAspect;

		const perspectiveCamera = camera as THREE.PerspectiveCamera;
		const fov = THREE.MathUtils.degToRad(perspectiveCamera.fov);

		const visibleHeight =
			2 * Math.tan(fov / 2) * BACKGROUND_DISTANCE;

		const visibleWidth = visibleHeight * canvasAspect;

		// Tiny overscan to avoid thin borders, but not enough to crop badly.
		const overscan = 1.03;

		let width = visibleWidth;
		let height = visibleHeight;

		// Object-fit: cover, but with correct camera math and minimal crop.
		if (imageAspect > canvasAspect) {
			height = visibleHeight * overscan;
			width = height * imageAspect;
		} else {
			width = visibleWidth * overscan;
			height = width / imageAspect;
		}

		return { width, height };
	}, [camera, size.width, size.height, texture.image]);

	return (
		<mesh
			position={[0, 0, -BACKGROUND_DISTANCE]}
			renderOrder={-1000}
			frustumCulled={false}
		>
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

function CallCamera({ backgroundUrl }: { backgroundUrl: string | null }) {
	return (
		<PerspectiveCamera
			makeDefault
			position={[0, 1.45, 2.6]}
			fov={28}
			near={0.1}
			far={100}
			onUpdate={(camera) => {
				camera.lookAt(0, 1.35, 0);
			}}
		>
			{backgroundUrl && <CameraBackground url={backgroundUrl} />}
		</PerspectiveCamera>
	);
}

function ReadyPlayerMeAvatar({ url }: { url: string }) {
	const { scene } = useGLTF(url);

	const clonedScene = useMemo(() => {
		return cloneSkeleton(scene) as THREE.Group;
	}, [scene]);

	useLayoutEffect(() => {
		clonedScene.traverse((object) => {
			if ((object as THREE.Mesh).isMesh) {
				object.frustumCulled = false;
			}
		});

		// Normalize avatar so feet are on y = 0 and body is centered.
		const box = new THREE.Box3().setFromObject(clonedScene);
		const center = box.getCenter(new THREE.Vector3());

		clonedScene.position.x -= center.x;
		clonedScene.position.z -= center.z;
		clonedScene.position.y -= box.min.y;
	}, [clonedScene]);

	return (
		<group rotation={[0, AVATAR_Y_ROTATION, 0]} dispose={null}>
			<primitive object={clonedScene} />
		</group>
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
			<CallCamera backgroundUrl={backgroundUrl} />

			<ambientLight intensity={1.2} />
			<directionalLight position={[2, 4, 5]} intensity={1.5} />

			{modelUrl && <ReadyPlayerMeAvatar url={modelUrl} />}
		</>
	);
}

interface AvatarPreviewProps {
	modelUrl: string | null;
	backgroundUrl: string | null;
	className?: string;
}

function AvatarPreviewInner({ modelUrl, backgroundUrl }: AvatarPreviewProps) {
	return (
		<Canvas
			style={{ width: "100%", height: "100%" }}
			gl={{
				preserveDrawingBuffer: true,
				antialias: true,
				alpha: true,
			}}
			dpr={[1, 2]}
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
					Sem preview disponível
				</div>
			);
		}

		return this.props.children;
	}
}

export function AvatarPreview({
	modelUrl,
	backgroundUrl,
	className,
}: AvatarPreviewProps) {
	if (!modelUrl && !backgroundUrl) {
		return (
			<div
				className={cn(
					"relative w-full min-w-0 overflow-hidden rounded-md border bg-muted",
					"aspect-[4/3] min-h-56 sm:min-h-64",
					"flex items-center justify-center text-sm text-muted-foreground",
					className,
				)}
			>
				Selecione avatar e background
			</div>
		);
	}

	return (
		<div
			className={cn(
				"relative w-full min-w-0 overflow-hidden rounded-md border bg-muted",
				"aspect-[4/3] min-h-56 sm:min-h-64",
				className,
			)}
		>
			<PreviewErrorBoundary key={`${modelUrl ?? ""}-${backgroundUrl ?? ""}`}>
				<AvatarPreviewInner
					modelUrl={modelUrl}
					backgroundUrl={backgroundUrl}
				/>
			</PreviewErrorBoundary>
		</div>
	);
}
