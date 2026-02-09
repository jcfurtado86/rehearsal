import React, { useEffect, useRef, useMemo } from "react";
import { useGraph, useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations, useFBX } from "@react-three/drei";
import { SkeletonUtils } from "three-stdlib";
import * as THREE from "three";
import { lipsyncManager, connectMediaStreamToLipsync, disconnectMediaStream, VISEMES, VisemeType } from "../../lib/lipsync";

interface AvatarProps {
    isLeiaSpeaking?: boolean;
    audioStream?: MediaStream | null;
    position?: [number, number, number];
    scale?: number;
}

// Get all viseme values as typed array
const ALL_VISEMES: VisemeType[] = Object.values(VISEMES) as VisemeType[];

export const Avatar = React.memo(function Avatar({
    isLeiaSpeaking = false,
    audioStream,
    position = [0, -3.5, 5],
    scale = 3,
    ...props
}: AvatarProps) {
    // Load 3D model
    const { scene } = useGLTF("/models/674d75af3c0313725248ed0d.glb");

    // Clone scene once per component instance to avoid shared state issues
    const cloneRef = useRef<THREE.Group | null>(null);
    const clone = useMemo(() => {
        if (!cloneRef.current && scene) {
            cloneRef.current = SkeletonUtils.clone(scene);
        }
        return cloneRef.current ?? scene;
    }, [scene]);
    const { nodes, materials } = useGraph(clone) as { nodes: any; materials: any };

    // Load animation
    const { animations: idleAnimation } = useFBX("/animations/Idle.fbx");

    // Filter animation tracks to only include bones that exist in the model
    // This prevents THREE.js PropertyBinding errors for missing targets
    const filteredAnimation = useMemo(() => {
        if (!idleAnimation[0]) return null;
        const animation = idleAnimation[0].clone();

        // Filter tracks to only include those with targets that exist in our model
        animation.tracks = animation.tracks.filter(track => {
            const trackName = track.name;
            // Get the bone name (first part before the dot)
            const boneName = trackName.split('.')[0];

            // Check if this bone exists in our nodes
            // Skip tracks targeting "Armature" or other non-existent bones
            if (boneName === 'Armature') {
                return false; // Skip Armature tracks that cause errors
            }

            return nodes[boneName] !== undefined;
        });

        animation.name = "Idle";
        return animation;
    }, [idleAnimation, nodes]);

    const group = useRef<THREE.Group>(null);
    const { actions } = useAnimations(filteredAnimation ? [filteredAnimation] : [], group);

    // Track if morph targets are currently active (non-zero)
    const morphsActiveRef = useRef(false);
    const lastStreamRef = useRef<MediaStream | null>(null);
    const morphStateRef = useRef<Map<string, number>>(new Map());
    const lastHeadUuidRef = useRef<string | null>(null);
    const lastTeethUuidRef = useRef<string | null>(null);
    const animationTimeRef = useRef(0);

    // Smoothing configuration - faster for consonants, slower for vowels
    const smoothingFast = 0.25;
    const smoothingSlow = 0.12;
    const smoothingReset = 0.04;

    // Vowel visemes for determining smoothing speed
    const vowelVisemes: VisemeType[] = [VISEMES.aa, VISEMES.O, VISEMES.U, VISEMES.E, VISEMES.I];

    // Connect/disconnect MediaStream to lipsync manager
    useEffect(() => {
        if (audioStream && audioStream !== lastStreamRef.current) {
            console.log("[Avatar] Connecting audio stream to lipsync:", audioStream.id);
            connectMediaStreamToLipsync(audioStream);
            lastStreamRef.current = audioStream;
        }

        return () => {
            // Only disconnect when stream changes or component unmounts
            if (lastStreamRef.current) {
                console.log("[Avatar] Disconnecting audio stream from lipsync");
                disconnectMediaStream();
                lastStreamRef.current = null;
            }
        };
    }, [audioStream]);

    // Log when speaking state changes
    useEffect(() => {
        console.log("[Avatar] Speaking state changed:", isLeiaSpeaking, "Stream:", audioStream?.id);
    }, [isLeiaSpeaking, audioStream]);

    // Initialize idle animation with preserved time
    useEffect(() => {
        const idleAction = actions["Idle"];
        if (idleAction) {
            idleAction.reset();
            idleAction.time = animationTimeRef.current;
            idleAction.fadeIn(0.5).play();
        }
        return () => {
            if (idleAction) {
                animationTimeRef.current = idleAction.time;
                idleAction.fadeOut(0.5);
            }
        };
    }, [actions]);

    // Helper function to lerp morph targets across all skinned meshes
    const lerpMorphTarget = (target: string, value: number, speed: number) => {
        const headNode = nodes.Wolf3D_Head;
        const teethNode = nodes.Wolf3D_Teeth;

        if (headNode?.morphTargetDictionary && headNode?.morphTargetInfluences) {
            const headIndex = headNode.morphTargetDictionary[target];
            if (headIndex !== undefined) {
                headNode.morphTargetInfluences[headIndex] = THREE.MathUtils.lerp(
                    headNode.morphTargetInfluences[headIndex],
                    value,
                    speed
                );
            }
        }

        if (teethNode?.morphTargetDictionary && teethNode?.morphTargetInfluences) {
            const teethIndex = teethNode.morphTargetDictionary[target];
            if (teethIndex !== undefined) {
                teethNode.morphTargetInfluences[teethIndex] = THREE.MathUtils.lerp(
                    teethNode.morphTargetInfluences[teethIndex],
                    value,
                    speed
                );
            }
        }
    };

    // Animation frame loop for lipsync
    useFrame(() => {
        const headNode = nodes.Wolf3D_Head;
        const teethNode = nodes.Wolf3D_Teeth;

        if (!headNode || !teethNode) return;

        const nodesChanged =
            headNode?.uuid !== lastHeadUuidRef.current ||
            teethNode?.uuid !== lastTeethUuidRef.current;

        if (nodesChanged) {
            Object.entries(headNode.morphTargetDictionary ?? {}).forEach(([key, headIndex]) => {
                const savedValue = morphStateRef.current.get(key);
                if (savedValue !== undefined && headNode.morphTargetInfluences) {
                    headNode.morphTargetInfluences[headIndex] = savedValue;
                }
                const teethIndex = teethNode.morphTargetDictionary?.[key];
                if (savedValue !== undefined && teethIndex !== undefined && teethNode.morphTargetInfluences) {
                    teethNode.morphTargetInfluences[teethIndex] = savedValue;
                }
            });

            lastHeadUuidRef.current = headNode.uuid;
            lastTeethUuidRef.current = teethNode.uuid;
        }

        // Check if we should animate (speaking or stream connected)
        const shouldAnimate = isLeiaSpeaking && lipsyncManager.isMediaStreamConnected();

        // EMERGENCY EXIT: If we are not animating AND morphs are already reset, do NOTHING
        if (!shouldAnimate && !morphsActiveRef.current) {
            return;
        }

        if (shouldAnimate) {
            morphsActiveRef.current = true;

            // Process audio and get current viseme
            lipsyncManager.processAudio();
            const currentViseme = lipsyncManager.viseme;

            // Determine smoothing speed based on viseme type
            const isVowel = vowelVisemes.includes(currentViseme);
            const smoothing = isVowel ? smoothingSlow : smoothingFast;

            // Apply current viseme with smooth transition
            lerpMorphTarget(currentViseme, 1, smoothing);

            // Fade out other visemes
            ALL_VISEMES.forEach((viseme) => {
                if (viseme !== currentViseme) {
                    lerpMorphTarget(viseme, 0, isVowel ? smoothingSlow * 0.5 : smoothingFast * 0.5);
                }
            });
        } else {
            // Slowly reset all morph targets when not speaking
            let anyMorphStillActive = false;

            if (headNode.morphTargetDictionary) {
                Object.keys(headNode.morphTargetDictionary).forEach((key) => {
                    const headIndex = headNode.morphTargetDictionary[key];
                    const currentValue = headNode.morphTargetInfluences?.[headIndex] ?? 0;

                    if (currentValue > 0.001) {
                        anyMorphStillActive = true;
                        if (headNode.morphTargetInfluences) {
                            headNode.morphTargetInfluences[headIndex] = THREE.MathUtils.lerp(
                                currentValue,
                                0,
                                smoothingReset
                            );
                        }
                    } else if (currentValue !== 0 && headNode.morphTargetInfluences) {
                        headNode.morphTargetInfluences[headIndex] = 0;
                    }

                    const teethIndex = teethNode.morphTargetDictionary?.[key];
                    if (teethIndex !== undefined && teethNode.morphTargetInfluences) {
                        const teethValue = teethNode.morphTargetInfluences[teethIndex] ?? 0;
                        if (teethValue > 0.001) {
                            anyMorphStillActive = true;
                            teethNode.morphTargetInfluences[teethIndex] = THREE.MathUtils.lerp(
                                teethValue,
                                0,
                                smoothingReset
                            );
                        } else if (teethValue !== 0) {
                            teethNode.morphTargetInfluences[teethIndex] = 0;
                        }
                    }
                });
            }

            // Set active flag to false if all morphs are now 0
            if (!anyMorphStillActive) {
                morphsActiveRef.current = false;
            }
        }

        if (actions["Idle"]) {
            animationTimeRef.current = actions["Idle"].time;
        }

        if (headNode.morphTargetDictionary) {
            Object.keys(headNode.morphTargetDictionary).forEach((key) => {
                const headIndex = headNode.morphTargetDictionary[key];
                const currentValue = headNode.morphTargetInfluences?.[headIndex];
                if (currentValue !== undefined) {
                    morphStateRef.current.set(key, currentValue);
                }
            });
        }
    });

    return (
        <group {...props} position={position} scale={scale} dispose={null} ref={group}>
            <primitive object={nodes.Hips} />
            <skinnedMesh
                geometry={nodes.Wolf3D_Hair.geometry}
                material={materials.Wolf3D_Hair}
                skeleton={nodes.Wolf3D_Hair.skeleton}
            />
            <skinnedMesh
                geometry={nodes.Wolf3D_Glasses.geometry}
                material={materials.Wolf3D_Glasses}
                skeleton={nodes.Wolf3D_Glasses.skeleton}
            />
            <skinnedMesh
                geometry={nodes.Wolf3D_Body.geometry}
                material={materials.Wolf3D_Body}
                skeleton={nodes.Wolf3D_Body.skeleton}
            />
            <skinnedMesh
                geometry={nodes.Wolf3D_Outfit_Bottom.geometry}
                material={materials.Wolf3D_Outfit_Bottom}
                skeleton={nodes.Wolf3D_Outfit_Bottom.skeleton}
            />
            <skinnedMesh
                geometry={nodes.Wolf3D_Outfit_Footwear.geometry}
                material={materials.Wolf3D_Outfit_Footwear}
                skeleton={nodes.Wolf3D_Outfit_Footwear.skeleton}
            />
            <skinnedMesh
                geometry={nodes.Wolf3D_Outfit_Top.geometry}
                material={materials.Wolf3D_Outfit_Top}
                skeleton={nodes.Wolf3D_Outfit_Top.skeleton}
            />
            <skinnedMesh
                name="EyeLeft"
                geometry={nodes.EyeLeft.geometry}
                material={materials.Wolf3D_Eye}
                skeleton={nodes.EyeLeft.skeleton}
                morphTargetDictionary={nodes.EyeLeft.morphTargetDictionary}
                morphTargetInfluences={nodes.EyeLeft.morphTargetInfluences}
            />
            <skinnedMesh
                name="EyeRight"
                geometry={nodes.EyeRight.geometry}
                material={materials.Wolf3D_Eye}
                skeleton={nodes.EyeRight.skeleton}
                morphTargetDictionary={nodes.EyeRight.morphTargetDictionary}
                morphTargetInfluences={nodes.EyeRight.morphTargetInfluences}
            />
            <skinnedMesh
                name="Wolf3D_Head"
                geometry={nodes.Wolf3D_Head.geometry}
                material={materials.Wolf3D_Skin}
                skeleton={nodes.Wolf3D_Head.skeleton}
                morphTargetDictionary={nodes.Wolf3D_Head.morphTargetDictionary}
                morphTargetInfluences={nodes.Wolf3D_Head.morphTargetInfluences}
            />
            <skinnedMesh
                name="Wolf3D_Teeth"
                geometry={nodes.Wolf3D_Teeth.geometry}
                material={materials.Wolf3D_Teeth}
                skeleton={nodes.Wolf3D_Teeth.skeleton}
                morphTargetDictionary={nodes.Wolf3D_Teeth.morphTargetDictionary}
                morphTargetInfluences={nodes.Wolf3D_Teeth.morphTargetInfluences}
            />
        </group>
    );
}, (prevProps, nextProps) => {
    const prevPosition = prevProps.position ?? [0, -3.5, 5];
    const nextPosition = nextProps.position ?? [0, -3.5, 5];

    return (
        prevProps.isLeiaSpeaking === nextProps.isLeiaSpeaking &&
        prevProps.audioStream?.id === nextProps.audioStream?.id &&
        prevPosition[0] === nextPosition[0] &&
        prevPosition[1] === nextPosition[1] &&
        prevPosition[2] === nextPosition[2] &&
        (prevProps.scale ?? 3) === (nextProps.scale ?? 3)
    );
});

useGLTF.preload("/models/674d75af3c0313725248ed0d.glb");
