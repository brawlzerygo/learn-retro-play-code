--聖なるあかり
--Consecrated Light
--Learn Retro edison version: a DARK can be Tribute Summoned by Tributing Consecrated Light (site ruling), so its Normal Summon lock allows a Tribute Summon that Tributes it.
local s,id=GetID()
function s.initial_effect(c)
	--battle
	local e1=Effect.CreateEffect(c)
	e1:SetType(EFFECT_TYPE_SINGLE)
	e1:SetCode(EFFECT_AVOID_BATTLE_DAMAGE)
	e1:SetValue(s.tglimit)
	c:RegisterEffect(e1)
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_SINGLE)
	e2:SetCode(EFFECT_INDESTRUCTABLE_BATTLE)
	e2:SetValue(s.tglimit)
	c:RegisterEffect(e2)
	local e3=Effect.CreateEffect(c)
	e3:SetType(EFFECT_TYPE_FIELD)
	e3:SetCode(EFFECT_CANNOT_ATTACK_ANNOUNCE)
	e3:SetRange(LOCATION_MZONE)
	e3:SetTargetRange(LOCATION_MZONE,LOCATION_MZONE)
	e3:SetTarget(s.tglimit)
	c:RegisterEffect(e3)
	--disable spsummon
	local e4=Effect.CreateEffect(c)
	e4:SetType(EFFECT_TYPE_FIELD)
	e4:SetRange(LOCATION_MZONE)
	e4:SetCode(EFFECT_CANNOT_SUMMON)
	e4:SetProperty(EFFECT_FLAG_PLAYER_TARGET)
	e4:SetTargetRange(1,1)
	e4:SetTarget(s.sumlimit)
	c:RegisterEffect(e4)
	local e5=e4:Clone()
	e5:SetCode(EFFECT_CANNOT_SPECIAL_SUMMON)
	e5:SetTarget(s.tglimit)
	c:RegisterEffect(e5)
	--Tribute Summon a DARK by Tributing this card (site ruling)
	local e6=Effect.CreateEffect(c)
	e6:SetType(EFFECT_TYPE_FIELD)
	e6:SetCode(EFFECT_SUMMON_PROC)
	e6:SetProperty(EFFECT_FLAG_UNCOPYABLE)
	e6:SetRange(LOCATION_MZONE)
	e6:SetTargetRange(LOCATION_HAND,LOCATION_HAND)
	e6:SetCondition(s.proccon)
	e6:SetTarget(aux.FieldSummonProcTg(s.proctg,s.procsel))
	e6:SetOperation(s.procop)
	e6:SetValue(SUMMON_TYPE_TRIBUTE+s.mark)
	c:RegisterEffect(e6)
end
function s.tglimit(e,c)
	return c and c:IsAttribute(ATTRIBUTE_DARK)
end
--the summon by Tributing Consecrated Light carries this mark in its summon type
s.mark=0x29
function s.sumlimit(e,c,sump,sumtype)
	return c:IsAttribute(ATTRIBUTE_DARK) and (sumtype&0xff)~=s.mark
end
function s.ntribute(c)
	local lv=c:GetLevel()
	if lv>=7 then return 2 elseif lv>=5 then return 1 end
	return 0
end
function s.clfilter(c)
	return c:IsFaceup() and c:IsCode(id) and not c:IsDisabled()
end
--every face-up Consecrated Light must be among the Tributes, and this one answers for all of them
function s.cls(e,c)
	local cls=Duel.GetMatchingGroup(s.clfilter,0,LOCATION_MZONE,LOCATION_MZONE,nil)
	if #cls==0 or cls:GetMinGroup(Card.GetFieldID):GetFirst()~=e:GetHandler() then return nil end
	local mg=Duel.GetTributeGroup(c)
	if cls:IsExists(function(tc) return not mg:IsContains(tc) end,1,nil) then return nil end
	return cls,mg-cls
end
function s.proccon(e,c,minc,zone,relzone,exeff)
	if c==nil then return true end
	local n=s.ntribute(c)
	if n==0 or minc>n then return false end
	local cls,rest=s.cls(e,c)
	return cls~=nil and #cls<=n and #rest>=n-#cls
end
function s.procsel(e,tp,eg,ep,ev,re,r,rp,chk,c,minc,zone,relzone,exeff)
	local n=s.ntribute(c)
	local cls,rest=s.cls(e,c)
	Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_RELEASE)
	local g=cls:Select(tp,#cls,#cls,nil)
	if not g or #g<#cls then return false end
	if n>#cls then
		Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_RELEASE)
		local g2=rest:Select(tp,n-#cls,n-#cls,nil)
		if not g2 then return false end
		g:Merge(g2)
	end
	g:KeepAlive()
	e:SetLabelObject(g)
	return true
end
function s.procop(e,tp,eg,ep,ev,re,r,rp,c,minc,zone,relzone,exeff)
	local g=e:GetLabelObject()
	c:SetMaterial(g)
	Duel.Release(g,REASON_SUMMON+REASON_MATERIAL)
	g:DeleteGroup()
end
function s.proctg(e,c)
	return c:IsAttribute(ATTRIBUTE_DARK)
end