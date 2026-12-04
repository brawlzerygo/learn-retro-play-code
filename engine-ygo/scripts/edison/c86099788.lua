--異星の最終戦士
--The Last Warrior from Another Planet
--Learn Retro edison version (same as the Goat one; the Edison rulings say the same, shared cards 2026-12-02): its controller can still Tribute Summon a Level 5 or higher monster by Tributing this card (goatformat.com ruling: "This card may be Tributed to Tribute Summon a Level 5 or higher monster"); every other Normal Summon stays blocked.
local s,id=GetID()
local LWSUM=SUMMON_TYPE_TRIBUTE+0x5a1
function s.initial_effect(c)
	--fusion material
	c:EnableReviveLimit()
	Fusion.AddProcMix(c,true,true,71466592,88472456)
	--destroy
	local e1=Effect.CreateEffect(c)
	e1:SetDescription(aux.Stringid(id,0))
	e1:SetCategory(CATEGORY_DESTROY)
	e1:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_F)
	e1:SetCode(EVENT_SPSUMMON_SUCCESS)
	e1:SetTarget(s.target)
	e1:SetOperation(s.operation)
	c:RegisterEffect(e1)
	--disable summon
	local e2=Effect.CreateEffect(c)
	e2:SetType(EFFECT_TYPE_FIELD)
	e2:SetRange(LOCATION_MZONE)
	e2:SetCode(EFFECT_CANNOT_SPECIAL_SUMMON)
	e2:SetProperty(EFFECT_FLAG_PLAYER_TARGET)
	e2:SetTargetRange(1,1)
	c:RegisterEffect(e2)
	local e3=e2:Clone()
	e3:SetCode(EFFECT_CANNOT_FLIP_SUMMON)
	c:RegisterEffect(e3)
	local e4=e2:Clone()
	e4:SetCode(EFFECT_CANNOT_SUMMON)
	e4:SetTarget(s.sumlimit)
	c:RegisterEffect(e4)
	--Tribute Summon a Level 5+ monster by Tributing this card
	local e5=Effect.CreateEffect(c)
	e5:SetDescription(aux.Stringid(id,0))
	e5:SetType(EFFECT_TYPE_FIELD)
	e5:SetCode(EFFECT_SUMMON_PROC)
	e5:SetRange(LOCATION_MZONE)
	e5:SetTargetRange(LOCATION_HAND,0)
	e5:SetTarget(aux.FieldSummonProcTg(s.proctg,s.procsel))
	e5:SetCondition(s.proccon)
	e5:SetOperation(s.procop)
	e5:SetValue(LWSUM)
	c:RegisterEffect(e5)
end
function s.sumlimit(e,c,sump,sumtype,sumpos,targetp)
	return sumtype~=LWSUM
end
local function need(c)
	local lv=c:GetLevel()
	if lv>=7 then return 2 elseif lv>=5 then return 1 end
	return 0
end
function s.proctg(e,c)
	return c:IsLevelAbove(5) and c:IsSummonableCard()
end
function s.proccon(e,c,minc,zone,relzone,exeff)
	if c==nil then return true end
	local tp=c:GetControler()
	local lw=e:GetHandler()
	local n=need(c)
	if n==0 or minc>n or lw:IsControler(1-tp) then return false end
	local mg=Duel.GetTributeGroup(c)
	return mg:IsContains(lw) and #mg>=n and Duel.CheckTribute(c,n,n,mg,tp,zone)
end
function s.procsel(e,tp,eg,ep,ev,re,r,rp,chk,c)
	local lw=e:GetHandler()
	local n=need(c)
	local g=Group.FromCards(lw)
	if n>1 then
		local rest=Duel.GetTributeGroup(c)
		rest:RemoveCard(lw)
		Duel.Hint(HINT_SELECTMSG,tp,HINTMSG_RELEASE)
		local sg=rest:Select(tp,n-1,n-1,nil)
		if not sg or #sg<n-1 then return false end
		g:Merge(sg)
	end
	g:KeepAlive()
	e:SetLabelObject(g)
	return true
end
function s.procop(e,tp,eg,ep,ev,re,r,rp,c)
	local g=e:GetLabelObject()
	if not g then return end
	c:SetMaterial(g)
	Duel.Release(g,REASON_SUMMON+REASON_MATERIAL)
	g:DeleteGroup()
end
function s.target(e,tp,eg,ep,ev,re,r,rp,chk)
	if chk==0 then return true end
	local g=Duel.GetMatchingGroup(aux.TRUE,tp,LOCATION_MZONE,0,e:GetHandler())
	Duel.SetOperationInfo(0,CATEGORY_DESTROY,g,#g,0,0)
end
function s.operation(e,tp,eg,ep,ev,re,r,rp)
	local g=Duel.GetMatchingGroup(aux.TRUE,tp,LOCATION_MZONE,0,e:GetHandler())
	Duel.Destroy(g,REASON_EFFECT)
end
