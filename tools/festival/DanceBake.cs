using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;
public static class DanceBake {
 public static void Export(){
 var go=UnityEngine.Object.Instantiate(AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Rig.fbx"));
 var anim=go.GetComponent<Animator>();anim.cullingMode=AnimatorCullingMode.AlwaysAnimate;
 anim.applyRootMotion=false;
 var bones=Enumerable.Range(0,(int)HumanBodyBones.LastBone).Where(i=>anim.GetBoneTransform((HumanBodyBones)i)!=null).ToArray();
 var nodes=bones.Select(i=>anim.GetBoneTransform((HumanBodyBones)i)).ToArray();
 var order=bones.Select(i=>((HumanBodyBones)i).ToString()).ToArray();
 Debug.Log("DANCE "+string.Join(",",order));
 Directory.CreateDirectory("Baked");File.WriteAllLines("Baked/order.txt",order);
 Action<BinaryWriter> save=w=>{foreach(var b in nodes){
 var p=b.position;var q=b.rotation;
 foreach(float v in new[]{-p.x,p.y,p.z,q.x,-q.y,-q.z,q.w})w.Write(v);
 }};
 using(var w=new BinaryWriter(File.Create("Baked/bind.raw")))save(w);
 foreach(var f in Directory.GetFiles("Assets","*.anim")){
 var clip=AssetDatabase.LoadAssetAtPath<AnimationClip>(f);
 var graph=PlayableGraph.Create("Bake"); graph.SetTimeUpdateMode(DirectorUpdateMode.Manual);
 var output=AnimationPlayableOutput.Create(graph,"out",anim);
 var player=AnimationClipPlayable.Create(graph,clip); player.SetApplyFootIK(false); output.SetSourcePlayable(player);
 graph.Play();int count=Mathf.CeilToInt(clip.length*30);
 using(var w=new BinaryWriter(File.Create("Baked/"+Path.GetFileNameWithoutExtension(f)+".raw"))){
 w.Write(clip.length);w.Write(count);
 for(int i=0;i<count;i++){player.SetTime((double)i*clip.length/count); graph.Evaluate(0);save(w);}
 }
 Debug.Log("DANCE "+f+" "+clip.length+" "+nodes[0].position+" "+anim.bodyPosition);
 graph.Destroy();
 }
 }
}
