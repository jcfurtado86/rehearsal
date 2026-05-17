import { useAnimations, useFBX, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { SkeletonUtils } from "three-stdlib";
import { getLipsyncManager, VISEMES, type VisemeValue } from "@/lib/lipsync";
import { useAvatarStore } from "@/stores/avatar-store";

interface AvatarProps {
	position?: [number, number, number];
	scale?: number;
}

const VISEME_VALUES = Object.values(VISEMES) as VisemeValue[];

type LipsyncRuntime = {
	processAudio: () => void;
	viseme?: unknown;
	state?: unknown;
};

export function Avatar({ position = [0, -3.5, 5], scale = 3 }: AvatarProps) {
	const modelPath = useAvatarStore((s) => s.modelPath);
	const { scene } = useGLTF(modelPath);
	const { animations: idleRaw } = useFBX("/animations/Idle.fbx");
	const { animations: standingGreetingRaw } = useFBX(
		"/animations/StandingGreeting.fbx",
	);
	const model = useMemo(() => SkeletonUtils.clone(scene), [scene]);
	const animationRootRef = useRef<THREE.Group>(null);
	const [isBlinking, setIsBlinking] = useState(false);
	const skinnedMeshesRef = useRef<THREE.SkinnedMesh[]>([]);
	const clips = useMemo(() => {
		const greetingClip = standingGreetingRaw[0]?.clone();
		const idleClip = idleRaw[0]?.clone();

		if (greetingClip) greetingClip.name = "StandingGreeting";
		if (idleClip) idleClip.name = "Idle";

		return [greetingClip, idleClip].filter(Boolean) as THREE.AnimationClip[];
	}, [standingGreetingRaw, idleRaw]);
	const { actions } = useAnimations(
		clips as unknown as Parameters<typeof useAnimations>[0],
		animationRootRef as unknown as Parameters<typeof useAnimations>[1],
	);

	useEffect(() => {
		return () => {
			useAvatarStore.getState().setAvatarReady(false);
		};
	}, []);

	useEffect(() => {
		const greetingAction = actions.StandingGreeting;
		const idleAction = actions.Idle;
		if (!greetingAction && !idleAction) return;

		useAvatarStore.getState().setAvatarReady(true);
		let toIdleTimeout: ReturnType<typeof setTimeout> | null = null;

		if (greetingAction) {
			greetingAction.reset();
			greetingAction.setLoop(THREE.LoopOnce, 1);
			greetingAction.clampWhenFinished = true;
			greetingAction.fadeIn(0.2).play();

			const greetingDurationMs = greetingAction.getClip().duration * 1000;
			toIdleTimeout = setTimeout(() => {
				if (!idleAction) return;
				idleAction.reset().fadeIn(0.3).play();
				greetingAction.fadeOut(0.2);
			}, greetingDurationMs);
		} else if (idleAction) {
			idleAction.reset().fadeIn(0.3).play();
		}

		return () => {
			if (toIdleTimeout) clearTimeout(toIdleTimeout);
			greetingAction?.fadeOut(0.2);
			idleAction?.fadeOut(0.2);
		};
	}, [actions]);

	useEffect(() => {
		const meshes: THREE.SkinnedMesh[] = [];
		model.traverse((child) => {
			if (child instanceof THREE.SkinnedMesh && child.morphTargetDictionary) {
				meshes.push(child);
			}
		});
		skinnedMeshesRef.current = meshes;
	}, [model]);

	useEffect(() => {
		let blinkTimeout: ReturnType<typeof setTimeout> | null = null;
		let blinkEndTimeout: ReturnType<typeof setTimeout> | null = null;

		const scheduleBlink = () => {
			blinkTimeout = setTimeout(
				() => {
					setIsBlinking(true);
					blinkEndTimeout = setTimeout(() => {
						setIsBlinking(false);
						scheduleBlink();
					}, 200);
				},
				THREE.MathUtils.randInt(2000, 5000),
			);
		};

		scheduleBlink();

		return () => {
			if (blinkTimeout) clearTimeout(blinkTimeout);
			if (blinkEndTimeout) clearTimeout(blinkEndTimeout);
		};
	}, []);

	const lerpMorphTarget = (target: string, value: number, speed: number) => {
		skinnedMeshesRef.current.forEach((mesh) => {
			const index = mesh.morphTargetDictionary?.[target];
			if (index === undefined || !mesh.morphTargetInfluences) return;
			mesh.morphTargetInfluences[index] = THREE.MathUtils.lerp(
				mesh.morphTargetInfluences[index],
				value,
				speed,
			);
		});
	};

	useFrame(() => {
		lerpMorphTarget("eyeBlinkLeft", isBlinking ? 1 : 0, 0.5);
		lerpMorphTarget("eyeBlinkRight", isBlinking ? 1 : 0, 0.5);

		const mgr = getLipsyncManager() as LipsyncRuntime | null;
		if (mgr) {
			mgr.processAudio();
		}

		const rawViseme = mgr?.viseme;
		const activeViseme: VisemeValue =
			typeof rawViseme === "string" &&
			VISEME_VALUES.includes(rawViseme as VisemeValue)
				? (rawViseme as VisemeValue)
				: VISEMES.sil;
		const state = mgr?.state === "vowel" ? "vowel" : "consonant";

		lerpMorphTarget(activeViseme, 1, state === "vowel" ? 0.2 : 0.4);
		for (const viseme of VISEME_VALUES) {
			if (viseme === activeViseme) continue;
			lerpMorphTarget(viseme, 0, state === "vowel" ? 0.1 : 0.2);
		}
	});

	return (
		<group
			position={position}
			scale={scale}
			dispose={null}
			ref={animationRootRef}
		>
			<primitive object={model} />
		</group>
	);
}

useGLTF.preload("/models/avatar1.glb");
useGLTF.preload("/models/avatar2highquality-oc.glb");
useGLTF.preload("/models/formal-masculino-02.glb");
useFBX.preload("/animations/Idle.fbx");
useFBX.preload("/animations/StandingGreeting.fbx");
